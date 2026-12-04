"""API web de Zyntra (FastAPI).

Rutas públicas (clientes y autoservicio de sucursal):
  GET  /                              la aplicación (HTML)
  GET  /api/catalogo                  sucursales, tipos, tarifas y artículos restringidos
  POST /api/cotizar                   costo estimado con desglose, sin registrar
  POST /api/escaner                   pasa un paquete por el escáner de ingreso a bodega
  POST /api/envios                    registra un envío con paquetes ya escaneados
                                      (sin sesión: autoservicio; con sesión: mostrador)
  GET  /api/rastreo/{guia}            rastreo para el cliente, sin datos de contacto
  WS   /ws?guia=…                     cambios de estado de esa guía (Observer)

Rutas del personal (encabezado «Authorization: Bearer <token>»):
  POST   /api/sesion                  inicia sesión con correo y contraseña
  GET    /api/sesion                  quién está conectado
  DELETE /api/sesion                  cierra la sesión
  GET  /api/envios                    lista de envíos
  GET  /api/envios/{guia}             detalle completo
  POST /api/envios/{guia}/estado      cambia el estado (State)
  POST /api/envios/{guia}/simular     avanza el envío solo, paso a paso
  GET  /api/sistema                   métricas y salud del bus de eventos
  POST /api/sistema/sms               simula la caída del SMS (solo administrador)
  POST /api/sistema/reprocesar        reintenta la cola de fallidos (solo administrador)
  GET  /api/bitacora                  bitácora de seguridad (solo administrador)
  GET  /api/bitacora                  bitácora de seguridad (solo administrador)
  WS   /ws?token=…                    todos los cambios de estado
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from typing import Optional

from fastapi import Body, Depends, FastAPI, Header, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles


from interfaz.servicio import DatosInvalidos, ServicioZyntra, SinAcceso, SinPermiso
from zyntra.dominio import Empleado, Rol
from zyntra.estados import TransicionInvalida
from zyntra.gestor import EnvioNoEncontrado

ESTATICO = Path(__file__).parent / "estatico"
TAMANO_MAXIMO_PETICION = 64 * 1024  # bytes; una petición más grande se rechaza (413)


def cabeceras_seguridad(host: str) -> dict[str, str]:
    """Cabeceras que el navegador aplica para frenar XSS, clickjacking y fugas de datos."""
    return {
        "Content-Security-Policy": (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; font-src 'self'; "
            f"connect-src 'self' ws://{host} wss://{host}; "
            "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"),
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Cross-Origin-Opener-Policy": "same-origin",
    }


def _ip(conexion: Request | WebSocket) -> str:
    return conexion.client.host if conexion.client else ""


def crear_app(con_ejemplos: bool = True) -> FastAPI:
    servicio = ServicioZyntra()

    @asynccontextmanager
    async def ciclo(_: FastAPI):
        await servicio.iniciar(con_ejemplos)
        yield
        await servicio.detener()

    app = FastAPI(title="Zyntra", lifespan=ciclo)
    app.state.servicio = servicio

    def _token(authorization: Optional[str]) -> Optional[str]:
        if authorization and authorization.lower().startswith("bearer "):
            return authorization[7:].strip()
        return None

    def empleado(request: Request, authorization: Optional[str] = Header(None)) -> Empleado:
        return servicio.empleado_de(_token(authorization), ip=_ip(request))

    def administrador(request: Request, authorization: Optional[str] = Header(None)) -> Empleado:
        return servicio.empleado_de(_token(authorization), Rol.ADMINISTRADOR, _ip(request))

    @app.middleware("http")
    async def proteger(request: Request, siguiente):
        """Rechaza peticiones enormes y agrega las cabeceras de seguridad a toda respuesta."""
        largo = request.headers.get("content-length")
        if largo and (not largo.isdigit() or int(largo) > TAMANO_MAXIMO_PETICION):
            respuesta: Response = JSONResponse({"error": "La petición es demasiado grande"},
                                               status_code=413)
        else:
            respuesta = await siguiente(request)
        for nombre, valor in cabeceras_seguridad(request.headers.get("host", "")).items():
            respuesta.headers.setdefault(nombre, valor)
        if request.url.path.startswith("/api/"):
            respuesta.headers["Cache-Control"] = "no-store"
        return respuesta

    @app.exception_handler(SinPermiso)
    async def _sin_permiso(_: Request, error: SinPermiso):
        return JSONResponse({"error": str(error)}, status_code=403)

    def empleado_opcional(authorization: Optional[str] = Header(None)) -> Optional[Empleado]:
        token = _token(authorization)
        return servicio.empleado_de(token) if token else None

    @app.exception_handler(SinAcceso)
    async def _sin_acceso(_: Request, error: SinAcceso):
        return JSONResponse({"error": str(error)}, status_code=401)

    @app.exception_handler(DatosInvalidos)
    async def _datos_invalidos(_: Request, error: DatosInvalidos):
        return JSONResponse({"error": str(error)}, status_code=422)

    @app.exception_handler(TransicionInvalida)
    async def _transicion(_: Request, error: TransicionInvalida):
        return JSONResponse({"error": str(error)}, status_code=409)

    @app.exception_handler(EnvioNoEncontrado)
    async def _no_encontrado(_: Request, error: EnvioNoEncontrado):
        return JSONResponse({"error": f"No existe un envío con la guía {error.args[0]}"},
                            status_code=404)

    @app.get("/", include_in_schema=False)
    async def inicio():
        return FileResponse(ESTATICO / "index.html")

    @app.get("/api/catalogo")
    async def catalogo():
        return servicio.catalogo()

    @app.post("/api/cotizar")
    async def cotizar(datos: dict[str, Any] = Body(...)):
        return servicio.cotizar(datos)

    @app.post("/api/escaner")
    async def escanear(datos: dict[str, Any] = Body(...)):
        return servicio.escanear(datos)

    @app.post("/api/envios", status_code=201)
    async def registrar(request: Request, datos: dict[str, Any] = Body(...),
                        quien: Optional[Empleado] = Depends(empleado_opcional)):
        envio = servicio.registrar(datos, quien)
        servicio.anotar(quien.email if quien else "autoservicio", "registro de envío",
                        f"{envio['guia']} ({envio['tipo']})", _ip(request))
        return envio

    @app.get("/api/rastreo/{guia}")
    async def rastreo(guia: str):
        return servicio.rastreo_publico(guia)

    # ---- Personal ----
    @app.post("/api/sesion")
    async def iniciar_sesion(request: Request, datos: dict[str, Any] = Body(...)):
        return servicio.iniciar_sesion(str(datos.get("email") or "")[:120],
                                       str(datos.get("contrasena") or "")[:200], _ip(request))

    @app.get("/api/sesion")
    async def sesion(quien: Empleado = Depends(empleado)):
        return servicio._perfil(quien)

    @app.delete("/api/sesion", status_code=204)
    async def cerrar_sesion(request: Request, authorization: Optional[str] = Header(None)):
        servicio.cerrar_sesion(_token(authorization), _ip(request))

    @app.get("/api/envios")
    async def listar(_: Empleado = Depends(empleado)):
        return servicio.listar()

    @app.get("/api/envios/{guia}")
    async def detalle(guia: str, _: Empleado = Depends(empleado)):
        return servicio.detalle(guia)

    @app.post("/api/envios/{guia}/estado")
    async def cambiar_estado(request: Request, guia: str, datos: dict[str, Any] = Body(...),
                             quien: Empleado = Depends(empleado)):
        destino = str(datos.get("destino", ""))
        resultado = servicio.cambiar_estado(guia, destino, str(datos.get("descripcion", ""))[:200])
        servicio.anotar(quien.email, "cambio de estado", f"{guia} → {destino}", _ip(request))
        return resultado

    @app.post("/api/envios/{guia}/simular")
    async def simular(request: Request, guia: str, quien: Empleado = Depends(empleado)):
        resultado = servicio.simular(guia)
        servicio.anotar(quien.email, "simular recorrido", guia, _ip(request))
        return resultado

    @app.get("/api/sistema")
    async def sistema(_: Empleado = Depends(empleado)):
        return servicio.sistema()

    @app.post("/api/sistema/sms")
    async def tirar_sms(request: Request, datos: dict[str, Any] = Body(...),
                        quien: Empleado = Depends(administrador)):
        caido = bool(datos.get("caido"))
        servicio.anotar(quien.email, "servicio de SMS", "simula caída" if caido else "restablece",
                        _ip(request))
        return servicio.tirar_sms(caido)

    @app.post("/api/sistema/reprocesar")
    async def reprocesar(request: Request, quien: Empleado = Depends(administrador)):
        servicio.anotar(quien.email, "reprocesar fallidos", "", _ip(request))
        return await servicio.reprocesar()

    @app.get("/api/bitacora")
    async def bitacora(_: Empleado = Depends(administrador)):
        return [e.como_dict() for e in servicio.bitacora]

    @app.websocket("/ws")
    async def en_vivo(ws: WebSocket):
        """Cada pantalla abierta recibe los cambios de estado al momento.

        El personal (?token=…) recibe todos; un cliente (?guia=…) solo los de su guía."""
        token, guia = ws.query_params.get("token"), (ws.query_params.get("guia") or "").upper()
        try:
            if token:
                servicio.empleado_de(token)
            elif not guia:
                raise SinAcceso("Falta la guía o la sesión")
        except SinAcceso:
            await ws.close(code=4401)
            return
        await ws.accept()
        cola = servicio.transmisor.conectar()
        recibir = asyncio.create_task(ws.receive_text())  # detecta cuando se cierra
        try:
            while True:
                siguiente = asyncio.create_task(cola.get())
                hechas, _ = await asyncio.wait({siguiente, recibir},
                                               return_when=asyncio.FIRST_COMPLETED)
                if recibir in hechas:
                    siguiente.cancel()
                    recibir.result()  # lanza WebSocketDisconnect si se cerró
                    recibir = asyncio.create_task(ws.receive_text())
                    continue
                evento = siguiente.result()
                if not token and evento.numero_guia != guia:
                    continue
                await ws.send_json({"guia": evento.numero_guia,
                                    "anterior": evento.anterior.value,
                                    "nuevo": evento.nuevo.value,
                                    "descripcion": evento.descripcion,
                                    "hora": evento.marca_tiempo.isoformat(timespec="seconds")})
        except WebSocketDisconnect:
            pass
        finally:
            recibir.cancel()
            servicio.transmisor.desconectar(cola)

    app.mount("/estatico", StaticFiles(directory=ESTATICO), name="estatico")
    return app


app = crear_app()
