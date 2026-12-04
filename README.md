# Zyntra

Sistema de gestión de envíos de una paquetería con sede en Tegucigalpa, Honduras. Registra envíos nacionales, internacionales y express, calcula su costo en lempiras, controla su ciclo de vida y avisa al cliente cada vez que su paquete cambia de estado.

Proyecto integrador de Ingeniería de Software II, Universidad Anáhuac Mayab.

## Cómo ejecutarlo

Requiere Python 3.11 o superior. El núcleo no usa librerías externas; la interfaz web usa FastAPI (ver abajo).

```bash
python -m zyntra.demo        # demostración de punta a punta
python -m unittest -v        # 121 pruebas automáticas
```

## Interfaz web

Aplicación visual que usa el mismo código de `zyntra` (los patrones y el módulo de tiempo real). Se ve en el navegador.

**Paso 1.** Instale las dependencias (solo la primera vez):

```bash
pip install -r requirements.txt
```

**Paso 2.** Arranque la aplicación:

```bash
python -m interfaz
```

Se abre el navegador en http://127.0.0.1:8000. Para detenerla, presione `Ctrl+C` en la terminal.

La aplicación tiene tres partes:

| Parte | Dirección | Para quién | Qué hace |
| --- | --- | --- | --- |
| Sitio de clientes | `#/inicio` | Público | Tipos de envío, cómo funciona, artículos que no se pueden enviar, sucursales, cotización en línea (`#/cotizar`) y rastreo por número de guía (`#/rastrear`). No muestra datos de otros clientes. |
| Autoservicio | `#/autoservicio` (o `#/autoservicio/2` para otra sucursal) | Cliente en la sucursal | Pantalla táctil: elige tipo y destino, declara el contenido, pasa el paquete por el escáner, escribe sus datos y recibe la guía y la etiqueta. |
| Área del personal | `#/admin` | Empleados con sesión | Panel de operaciones (mapa, envíos, actividad en vivo), recepción en mostrador con escáner, detalle de cada envío con su máquina de estados, y monitor del sistema. |

**Escáner de ingreso a bodega.** Ningún envío se registra sin que su paquete pase por el escáner (`zyntra/inspeccion.py`). El escáner da el peso y las medidas reales, con las que se cobra, y toma rayos X. `ControlIngreso` rechaza el paquete si la declaración o los rayos X muestran un artículo restringido (explosivos, armas, inflamables, aerosoles, baterías de litio sueltas, químicos, drogas) o si pasa de 70 kg o de 150 cm por lado. En esta versión el escáner es simulado: genera la lectura según el tamaño elegido, y el interruptor «Demostración» hace que los rayos X encuentren algo prohibido.

**Fotos.** Las fotos del sitio son de Unsplash (licencia gratuita, permite uso comercial) y están en `web/public/fotos/`. Fotógrafos: Artem Balashevsky, Maksym Tymchyk, Venti Views, Bench Accounting, David Pisnoy y CHUTTERSNAP. Los créditos también aparecen en el pie de página.

**Cuentas de demostración del personal.** La contraseña se puede cambiar con la variable de entorno indicada; si no se define, se usa la de demostración.

| Correo | Rol | Contraseña de demostración | Variable de entorno |
| --- | --- | --- | --- |
| `admin@zyntra.hn` | Administrador (puede simular la caída del SMS y reprocesar avisos) | `zyntra-admin` | `ZYNTRA_CLAVE_ADMIN` |
| `mostrador@zyntra.hn` | Empleado de sucursal | `zyntra-mostrador` | `ZYNTRA_CLAVE_MOSTRADOR` |

La sesión dura 8 horas y se borra al cerrar la pestaña. Tras 5 contraseñas incorrectas, la cuenta espera un minuto.

**Seguridad.** Lo que protege al sistema y la prueba que lo comprueba (`tests/test_seguridad.py`):

| Protección | Cómo funciona |
| --- | --- |
| Contraseñas | Se guardan como hash PBKDF2-SHA256 con sal y se comparan en tiempo constante. Si el correo no existe se calcula igual un hash señuelo y el mensaje es el mismo, para no revelar qué correos existen. |
| Sesión | Token aleatorio de 32 bytes en la cabecera `Authorization: Bearer`. Vence a las 8 horas o tras 30 minutos sin uso. |
| Roles | Sin sesión: 401. Con sesión pero sin el rol: 403 (por ejemplo, el mostrador no puede tirar el SMS ni ver la bitácora). |
| Fuerza bruta | 5 contraseñas incorrectas seguidas ponen la cuenta en espera 60 segundos. |
| Cabeceras | `Content-Security-Policy` sin scripts en línea, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`; la API responde `Cache-Control: no-store`. |
| Tamaño | Peticiones de más de 64 KB se rechazan con 413. |
| Bitácora | Inicios de sesión, fallos, accesos denegados y cada acción del personal quedan con hora, usuario e IP. El administrador la ve en Sistema; nunca guarda contraseñas. |

| Pantalla del personal | Qué hace | Patrón que muestra |
| --- | --- | --- |
| Panel | Indicadores, mapa de la red con cada envío en camino, lista de envíos con menú de acciones y movimientos en vivo | Observer |
| Recepción | Asistente de cuatro pasos; en el tercero cada paquete pasa por el escáner y la cotización apila las capas del costo | Factory Method, Decorator |
| Detalle del envío | Diagrama vivo de la máquina de estados; muestra si se registró en mostrador o en autoservicio y el escaneo de cada paquete | State |
| Sistema | Diagrama del bus donde cada aviso viaja a sus suscriptores; métricas, circuitos y cola de fallidos | Módulo de respuesta |

En el área del personal, la opción «Mostrar patrones» del menú de la cuenta marca en cada pantalla qué patrón está trabajando y explica cómo. Tiene tema claro y oscuro, funciona en el teléfono y respeta la opción de reducir movimiento del sistema. Los datos viven en memoria: al reiniciar vuelven los cuatro envíos de ejemplo.

El código está en `interfaz/` (`servicio.py` traduce la pantalla al dominio y `app.py` es la API) y en `web/`, la página (React, TypeScript, Tailwind CSS, componentes al estilo shadcn/ui y Motion). La página ya compilada vive en `interfaz/estatico/`, así que `python -m interfaz` no necesita Node.

### Cambiar la página

Requiere Node 20 o superior. Con `python -m interfaz` corriendo en otra terminal:

```bash
cd web
npm install
npm run dev
```

`npm run dev` abre una versión que se recarga sola al guardar y le pide los datos al servidor de Python. Al terminar, `npm run build` compila la página a `interfaz/estatico/`; esa carpeta se sube al repositorio junto con el código.

## Patrones de diseño

| Patrón | Familia | Archivo | Problema que resuelve |
| --- | --- | --- | --- |
| Factory Method | Creacional | `zyntra/creadores.py` | DT-1, DT-2, DT-6: decisión por tipo repetida, tipos como texto, datos sin validar |
| Decorator | Estructural | `zyntra/costos.py` | DT-4: una sola clase calculaba todo el costo |
| State | Comportamiento | `zyntra/estados.py` | DT-2, DT-3: estados como texto y transiciones con if anidados |
| Observer | Comportamiento | `zyntra/eventos.py` | DT-7: no había forma de avisar los cambios |

DT-5 (tarifas escritas en el código) se resuelve con `zyntra/datos/tarifas.json`.

## Módulo de respuesta (v2.0)

El bus de eventos atiende avisos concurrentes sin bloquear el registro de envíos y sigue funcionando cuando un servicio externo falla.

| Mecanismo | Archivo | Qué garantiza | Issue |
| --- | --- | --- | --- |
| Reintentos con espera exponencial y cola de fallidos | `zyntra/eventos.py` | Un fallo pasajero no pierde el aviso; uno persistente queda para reprocesar | #2 |
| Circuit breaker por suscriptor | `zyntra/circuito.py` | Tras 5 fallos seguidos no se llama al servicio caído durante 30 s | #3 |
| 4 trabajadores con partición por guía | `zyntra/eventos.py` | Avisos en paralelo, en orden para cada envío | #4 |
| Candado por envío y publicación segura entre hilos | `zyntra/gestor.py` | Dos escaneos simultáneos no corrompen el estado | #5 |
| Outbox en disco (JSON Lines) | `zyntra/outbox.py` | Los avisos pendientes sobreviven a un reinicio sin duplicarse | #6 |
| Latencia (promedio, p95, máx.) y `salud()` | `zyntra/eventos.py` | Se mide el tiempo real y se detecta un servicio degradado | #7 |

La sección 6 de `python -m zyntra.demo` muestra las métricas con un servicio caído simulado. Las pruebas del módulo están en `tests/test_respuesta.py`; las de concurrencia se verificaron fallando contra el código anterior antes de aplicar cada cambio.

Límite conocido: como los avisos de un mismo envío se entregan en orden, un servicio caído retrasa los siguientes de ese envío hasta que su circuito se abre (~1.1 s de latencia promedio en la demo).

## Estructura

```
legado/envio_legado.py   Versión original (v0.1), conservada para comparar
zyntra/
  dominio/               Usuarios, paquetes, puntos logísticos, seguro, rastreo
  tarifas.py             TipoEnvio y carga de tarifas
  envios.py              Envio y sus tres tipos
  creadores.py           Factory Method
  costos.py              Decorator
  estados.py             State
  eventos.py             Observer (bus de eventos) con reintentos, trabajadores y métricas
  circuito.py            Circuit breaker
  outbox.py              Registro de avisos en disco
  notificadores.py       Observadores concretos
  gestor.py              Capa de aplicación que une los patrones
  demo.py                Demostración
interfaz/                API web (FastAPI) y página compilada, sin internet
web/                     Código de la página (React + Tailwind)
tests/                   Pruebas automáticas
docs/uml/                Diagramas UML (PlantUML) e imágenes en docs/uml/img
```

## Diagramas

Los diagramas de `docs/uml` se escribieron a partir del código. La prueba `tests/test_diagramas.py` comprueba que cada clase, atributo y método dibujado existe en el código, y que toda clase de `zyntra` aparece en algún diagrama. Si el código cambia y el diagrama no, la prueba falla.

Para la entrega final se agregaron diagramas de tiempo real, disponibilidad y seguridad: `13_secuencia_respuesta` (un cambio de estado con el SMS caído), `14_recuperacion_outbox` (reenvío tras un reinicio), `15_despliegue` (nodos, capas y servicios externos) y `16_seguridad_sesion` (inicio de sesión, roles y bloqueo).

## Versiones

- `v0.1`: versión de partida, una sola clase `Envio`.
- `v1.0`: versión refactorizada con los cuatro patrones (Primer Parcial).
- `v2.0`: módulo de respuesta en tiempo real y gestión de configuración (Segundo Parcial).

En la v1.0 cada patrón se desarrolló en su propia rama (`feature/...`). Desde la v2.0 cada cambio tiene un issue y un pull request revisado, y GitHub Actions corre las pruebas en Python 3.11 y 3.13. Los cambios están en [CHANGELOG.md](CHANGELOG.md) y el flujo de trabajo en [CONTRIBUTING.md](CONTRIBUTING.md).
