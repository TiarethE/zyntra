"""Control de ingreso a bodega: ningún paquete entra sin pasar por el escáner.

El escáner da el peso y las medidas reales (con eso se cobra) y la imagen de
rayos X. ``ControlIngreso`` revisa esa lectura junto con lo que el cliente
declaró y decide si el paquete puede entrar. Si encuentra algo peligroso o
fuera de los límites, el paquete se rechaza y no se puede registrar el envío.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal

from zyntra.dominio import Paquete


@dataclass(frozen=True)
class ArticuloRestringido:
    nombre: str
    motivo: str
    claves: tuple[str, ...]  # palabras que lo delatan en la declaración


ARTICULOS_RESTRINGIDOS: tuple[ArticuloRestringido, ...] = (
    ArticuloRestringido("Explosivos y pirotecnia", "Pueden detonar con golpes o calor.",
                        ("explosivo", "explosivos", "polvora", "pirotecnia", "cohete", "cohetes",
                         "fuegos artificiales", "dinamita", "granada")),
    ArticuloRestringido("Armas y municiones", "Requieren permisos que una paquetería no gestiona.",
                        ("arma", "armas", "pistola", "revolver", "rifle", "escopeta", "municion",
                         "municiones", "bala", "balas", "cartucho", "cartuchos")),
    ArticuloRestringido("Líquidos inflamables", "Se encienden con facilidad durante el transporte.",
                        ("gasolina", "diesel", "combustible", "queroseno", "kerosene", "thinner",
                         "solvente", "alcohol etilico", "encendedor", "encendedores")),
    ArticuloRestringido("Gases comprimidos y aerosoles", "Pueden explotar por cambios de presión.",
                        ("aerosol", "aerosoles", "spray", "cilindro de gas", "tanque de gas",
                         "extintor", "propano", "butano")),
    ArticuloRestringido("Baterías de litio sueltas", "Se incendian si hacen cortocircuito.",
                        ("bateria de litio", "baterias de litio", "power bank", "powerbank",
                         "pila de litio", "pilas de litio")),
    ArticuloRestringido("Químicos corrosivos o tóxicos", "Dañan otros paquetes y a quien los maneja.",
                        ("acido", "cloro", "lejia", "veneno", "pesticida", "plaguicida",
                         "herbicida", "mercurio")),
    ArticuloRestringido("Drogas ilícitas", "Su transporte es un delito.",
                        ("droga", "drogas", "marihuana", "cocaina")),
)

LIMITE_PESO_KG = Decimal(70)
LIMITE_LADO_CM = Decimal(150)


def _normalizar(texto: str) -> str:
    sin_tildes = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in sin_tildes if unicodedata.category(c) != "Mn")


def articulos_en(texto: str) -> list[ArticuloRestringido]:
    """Artículos restringidos que se mencionan en un texto (sin importar tildes)."""
    limpio = f" {_normalizar(texto)} "
    return [a for a in ARTICULOS_RESTRINGIDOS
            if any(re.search(rf"\b{re.escape(c)}\b", limpio) for c in a.claves)]


@dataclass(frozen=True)
class Lectura:
    """Lo que mide el escáner: peso en kg y medidas en cm."""

    peso_kg: Decimal
    alto_cm: Decimal
    ancho_cm: Decimal
    largo_cm: Decimal

    def __post_init__(self) -> None:
        for nombre in ("peso_kg", "alto_cm", "ancho_cm", "largo_cm"):
            valor = Decimal(str(getattr(self, nombre)))
            if valor <= 0:
                raise ValueError(f"La lectura de {nombre} debe ser mayor que cero")
            object.__setattr__(self, nombre, valor)


@dataclass(frozen=True)
class Hallazgo:
    articulo: str
    origen: str  # «declaración», «rayos X» o «límites»
    detalle: str


@dataclass(frozen=True)
class Inspeccion:
    id: str
    contenido_declarado: str
    lectura: Lectura
    hallazgos: tuple[Hallazgo, ...]
    momento: datetime = field(default_factory=datetime.now)

    @property
    def aprobada(self) -> bool:
        return not self.hallazgos

    def paquete(self, valor_declarado: Decimal = Decimal(0), fragil: bool = False) -> Paquete:
        """El paquete que entra a la bodega, con el peso y las medidas del escáner."""
        if not self.aprobada:
            raise ValueError(f"El paquete del escaneo {self.id} fue rechazado y no puede ingresar")
        return Paquete(peso_kg=self.lectura.peso_kg, alto_cm=self.lectura.alto_cm,
                       ancho_cm=self.lectura.ancho_cm, largo_cm=self.lectura.largo_cm,
                       contenido=self.contenido_declarado, valor_declarado=valor_declarado,
                       fragil=fragil)


class ControlIngreso:
    """Revisa cada paquete antes de que entre a la bodega."""

    def inspeccionar(self, id_inspeccion: str, contenido_declarado: str, lectura: Lectura,
                     detectados_rayos_x: tuple[str, ...] = ()) -> Inspeccion:
        if not contenido_declarado.strip():
            raise ValueError("Se debe declarar el contenido del paquete antes de escanearlo")
        hallazgos: list[Hallazgo] = []
        for articulo in articulos_en(contenido_declarado):
            hallazgos.append(Hallazgo(articulo.nombre, "declaración",
                                      f"Se declaró «{contenido_declarado.strip()}». {articulo.motivo}"))
        nombres = {h.articulo for h in hallazgos}
        for nombre in detectados_rayos_x:
            articulo = next((a for a in ARTICULOS_RESTRINGIDOS if a.nombre == nombre), None)
            if articulo and articulo.nombre not in nombres:
                hallazgos.append(Hallazgo(articulo.nombre, "rayos X",
                                          f"La imagen muestra un objeto compatible. {articulo.motivo}"))
                nombres.add(articulo.nombre)
        if lectura.peso_kg > LIMITE_PESO_KG:
            hallazgos.append(Hallazgo("Fuera de límites", "límites",
                                      f"Pesa {lectura.peso_kg} kg; el máximo es {LIMITE_PESO_KG} kg."))
        lado = max(lectura.alto_cm, lectura.ancho_cm, lectura.largo_cm)
        if lado > LIMITE_LADO_CM:
            hallazgos.append(Hallazgo("Fuera de límites", "límites",
                                      f"Un lado mide {lado} cm; el máximo es {LIMITE_LADO_CM} cm."))
        return Inspeccion(id=id_inspeccion, contenido_declarado=contenido_declarado.strip(),
                          lectura=lectura, hallazgos=tuple(hallazgos))
