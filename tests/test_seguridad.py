"""Pruebas de seguridad de la interfaz web.

Cubren lo que pide la rúbrica del proyecto final: autenticación, roles,
bloqueo por intentos, sesión con caducidad por inactividad, cabeceras de
seguridad (CSP), límite de tamaño y bitácora de auditoría.
"""

import re
import unittest
from pathlib import Path
from unittest import mock

try:
    from fastapi.testclient import TestClient

    from interfaz import servicio as modulo_servicio
    from interfaz.app import TAMANO_MAXIMO_PETICION, crear_app
    HAY_FASTAPI = True
except ImportError:  # pragma: no cover
    HAY_FASTAPI = False

ADMIN = {"email": "admin@zyntra.hn", "contrasena": "zyntra-admin"}
MOSTRADOR = {"email": "mostrador@zyntra.hn", "contrasena": "zyntra-mostrador"}
ESTATICO = Path(__file__).resolve().parent.parent / "interfaz" / "estatico"


@unittest.skipUnless(HAY_FASTAPI, "requiere FastAPI (pip install -r requirements.txt)")
class TestSeguridad(unittest.TestCase):
    def setUp(self):
        self.cliente = TestClient(crear_app(con_ejemplos=False))
        self.cliente.__enter__()

    def tearDown(self):
        self.cliente.__exit__(None, None, None)

    def _entrar(self, cuenta=ADMIN) -> dict:
        token = self.cliente.post("/api/sesion", json=cuenta).json()["token"]
        return {"Authorization": f"Bearer {token}"}

    # ---- Cabeceras ----
    def test_toda_respuesta_lleva_cabeceras_de_seguridad(self):
        for ruta in ("/", "/api/catalogo"):
            r = self.cliente.get(ruta)
            self.assertIn("default-src 'self'", r.headers["content-security-policy"])
            self.assertIn("frame-ancestors 'none'", r.headers["content-security-policy"])
            self.assertEqual(r.headers["x-content-type-options"], "nosniff")
            self.assertEqual(r.headers["x-frame-options"], "DENY")
            self.assertEqual(r.headers["referrer-policy"], "no-referrer")

    def test_la_api_no_se_guarda_en_cache(self):
        self.assertEqual(self.cliente.get("/api/catalogo").headers["cache-control"], "no-store")

    def test_la_csp_no_permite_scripts_en_linea(self):
        csp = self.cliente.get("/").headers["content-security-policy"]
        script = re.search(r"script-src ([^;]*)", csp).group(1)
        self.assertNotIn("unsafe-inline", script)
        # y la página no los necesita: ningún <script> sin src
        html = (ESTATICO / "index.html").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", html), [])

    # ---- Autenticación y roles ----
    def test_sin_token_no_hay_acceso_al_personal(self):
        for ruta in ("/api/envios", "/api/sistema", "/api/bitacora", "/api/sesion"):
            self.assertEqual(self.cliente.get(ruta).status_code, 401, ruta)

    def test_token_inventado_es_rechazado(self):
        r = self.cliente.get("/api/envios", headers={"Authorization": "Bearer inventado"})
        self.assertEqual(r.status_code, 401)

    def test_mostrador_no_ve_la_bitacora(self):
        r = self.cliente.get("/api/bitacora", headers=self._entrar(MOSTRADOR))
        self.assertEqual(r.status_code, 403)

    def test_cada_sesion_tiene_su_propio_token(self):
        self.assertNotEqual(self._entrar(), self._entrar())

    def test_correo_desconocido_da_el_mismo_mensaje(self):
        r1 = self.cliente.post("/api/sesion", json={"email": "nadie@zyntra.hn", "contrasena": "x"})
        r2 = self.cliente.post("/api/sesion", json={**ADMIN, "contrasena": "mala"})
        self.assertEqual((r1.status_code, r1.json()), (r2.status_code, r2.json()))

    def test_bloqueo_tras_cinco_intentos(self):
        malo = {**ADMIN, "contrasena": "mala"}
        for _ in range(modulo_servicio.INTENTOS_MAXIMOS):
            self.assertEqual(self.cliente.post("/api/sesion", json=malo).status_code, 401)
        # ya ni la contraseña buena entra durante la espera
        r = self.cliente.post("/api/sesion", json=ADMIN)
        self.assertEqual(r.status_code, 401)
        self.assertIn("intentos", r.json()["error"])

    def test_sesion_caduca_por_inactividad(self):
        cabecera = self._entrar()
        self.assertEqual(self.cliente.get("/api/envios", headers=cabecera).status_code, 200)
        reloj = modulo_servicio.time.monotonic() + modulo_servicio.INACTIVIDAD_S + 1
        with mock.patch.object(modulo_servicio.time, "monotonic", return_value=reloj):
            self.assertEqual(self.cliente.get("/api/envios", headers=cabecera).status_code, 401)

    # ---- Robustez ----
    def test_peticion_demasiado_grande_se_rechaza(self):
        r = self.cliente.post("/api/cotizar", content=b"x" * (TAMANO_MAXIMO_PETICION + 1),
                              headers={"Content-Type": "application/json"})
        self.assertEqual(r.status_code, 413)

    # ---- Bitácora ----
    def test_bitacora_registra_entradas_fallos_y_denegaciones(self):
        self.cliente.post("/api/sesion", json={**MOSTRADOR, "contrasena": "mala"})
        self.cliente.get("/api/bitacora", headers=self._entrar(MOSTRADOR))
        filas = self.cliente.get("/api/bitacora", headers=self._entrar()).json()
        acciones = [(f["usuario"], f["accion"], f["exito"]) for f in filas]
        self.assertIn(("mostrador@zyntra.hn", "inicio de sesión", False), acciones)
        self.assertIn(("mostrador@zyntra.hn", "acceso denegado", False), acciones)
        self.assertIn(("admin@zyntra.hn", "inicio de sesión", True), acciones)

    def test_bitacora_nunca_guarda_contrasenas(self):
        self.cliente.post("/api/sesion", json={**ADMIN, "contrasena": "secreto-123"})
        texto = str(self.cliente.get("/api/bitacora", headers=self._entrar()).json())
        self.assertNotIn("secreto-123", texto)
        self.assertNotIn("zyntra-admin", texto)


if __name__ == "__main__":
    unittest.main()
