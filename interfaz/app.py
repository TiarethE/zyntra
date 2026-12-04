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
  WS   /ws?token=…                    todos los cambios de estado
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from typing import Optional

from fastapi import Body, Depends, FastAPI, Header, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from interfaz.servicio import DatosInvalidos, ServicioZyntra, SinAcceso
from zyntra.dominio import Empleado, Rol
from zyntra.estados import TransicionInvalida
from zyntra.gestor import EnvioNoEncontrado

ESTATICO = Path(__file__).parent / "estatico"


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

    def empleado(authorization: Optional[str] = Header(None)) -> Empleado:
        return servicio.empleado_de(_token(authorization))

    def administrador(authorization: Optional[str] = Header(None)) -> Empleado:
        return servicio.empleado_de(_token(authorization), Rol.ADMINISTRADOR)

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
    async def registrar(datos: dict[str, Any] = Body(...),
                        quien: Optional[Empleado] = Depends(empleado_opcional)):
        return servicio.registrar(datos, quien)

    @app.get("/api/rastreo/{guia}")
    async def rastreo(guia: str):
        return servicio.rastreo_publico(guia)

    # ---- Personal ----
    @app.post("/api/sesion")
    async def iniciar_sesion(datos: dict[str, Any] = Body(...)):
        return servicio.iniciar_sesion(str(datos.get("email") or ""), str(datos.get("contrasena") or ""))

    @app.get("/api/sesion")
    async def sesion(quien: Empleado = Depends(empleado)):
        return servicio._perfil(quien)

    @app.delete("/api/sesion", status_code=204)
    async def cerrar_sesion(authorization: Optional[str] = Header(None)):
        servicio.cerrar_sesion(_token(authorization))

    @app.get("/api/envios")
    async def listar(_: Empleado = Depends(empleado)):
        return servicio.listar()

    @app.get("/api/envios/{guia}")
    async def detalle(guia: str, _: Empleado = Depends(empleado)):
        return servicio.detalle(guia)

    @app.post("/api/envios/{guia}/estado")
    async def cambiar_estado(guia: str, datos: dict[str, Any] = Body(...),
                             _: Empleado = Depends(empleado)):
        return servicio.cambiar_estado(guia, str(datos.get("destino", "")),
                                       str(datos.get("descripcion", "")))

    @app.post("/api/envios/{guia}/simular")
    async def simular(guia: str, _: Empleado = Depends(empleado)):
        return servicio.simular(guia)

    @app.get("/api/sistema")
    async def sistema(_: Empleado = Depends(empleado)):
        return servicio.sistema()

    @app.post("/api/sistema/sms")
    async def tirar_sms(datos: dict[str, Any] = Body(...), _: Empleado = Depends(administrador)):
        return servicio.tirar_sms(bool(datos.get("caido")))

    @app.post("/api/sistema/reprocesar")
    async def reprocesar(_: Empleado = Depends(administrador)):
        return await servicio.reprocesar()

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
