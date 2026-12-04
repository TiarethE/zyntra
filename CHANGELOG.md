# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [3.0.0] - 2026-12-04

Entrega final: interfaz web completa (sitio de clientes, autoservicio con escáner de ingreso a bodega y área del personal), seguridad probada y UML de tiempo real, disponibilidad y seguridad. 121 pruebas.

### Agregado
- Área del personal con inicio de sesión (`#/admin`): panel de operaciones, recepción en mostrador, detalle de envíos y monitor del sistema. Las rutas de operación de la API piden sesión; simular la caída del SMS y reprocesar avisos son solo para el administrador.
- Autoservicio en sucursal (`#/autoservicio`): el cliente elige tipo y destino, declara el contenido, pasa el paquete por el escáner y recibe guía y etiqueta.
- Control de ingreso a bodega (`zyntra/inspeccion.py`): ningún envío se registra sin un escaneo aprobado. Se cobra con el peso y las medidas del escáner y se rechazan artículos restringidos y paquetes fuera de límites. Diagrama `12_ingreso_bodega.puml`.
- Rastreo público (`/api/rastreo/{guia}`) sin datos de contacto; en vivo, cada cliente recibe solo los cambios de su guía.
- Seguridad para la entrega final: cabeceras `Content-Security-Policy`, `X-Frame-Options`, `nosniff`, `Referrer-Policy` y `Cache-Control: no-store` en la API; límite de 64 KB por petición (413); la sesión vence tras 30 minutos sin uso; 403 cuando el rol no alcanza; hash señuelo para correos desconocidos.
- Bitácora de seguridad (`GET /api/bitacora`, solo administrador) con inicios de sesión, fallos, accesos denegados y acciones del personal; se ve en la pantalla Sistema.
- Pruebas `tests/test_seguridad.py` (13).
- Diagramas UML de tiempo real, disponibilidad y seguridad: `13_secuencia_respuesta`, `14_recuperacion_outbox`, `15_despliegue`, `16_seguridad_sesion`.

### Cambiado
- Fotos reales en lugar de ilustraciones animadas: portada (camión en una carretera entre campos verdes, repartidor en moto, barco de contenedores), tarjetas de tipo de envío, «Dos formas de dejar su paquete», bienvenida del autoservicio y rastreo. La pantalla de acceso del personal vuelve a su fondo oscuro sin foto y ahora empieza con un bloque grande «¿Es cliente?» con botones para rastrear, cotizar y volver al inicio. Son fotos gratuitas de Unsplash guardadas en `web/public/fotos/` (WebP, 640 y 1600 px), así que el sitio sigue sin depender de internet; los créditos están en el pie de página.
- Cotizador rediseñado como una frase que se completa sobre la foto del tipo elegido: «Quiero enviar [una caja chica] desde [Tegucigalpa] hasta [La Ceiba] por envío [express]». Cada parte subrayada abre un menú, el precio aparece al lado junto con los tres tipos, debajo se ve el precio armado como una suma (tarifa + peso + extras = total) y en «Medidas exactas» la caja se dibuja como un plano a escala sobre una báscula, con cotas de colores (largo, ancho, alto) que coinciden con controles grandes «− valor +» que también se pueden escribir o mantener presionados; un recuadro explica con los números del paquete si se cobra el peso real o el volumétrico. Al final están la protección y el mapa de la ruta.
- Logo renovado: la misma cinta en Z con esquinas redondeadas, degradados en cada doblez, brillo en la parte de arriba y estela de velocidad detrás de la flecha. Ícono de la app con fondo azul noche y luz turquesa, y nombre «zyntra.» con punto naranja.
- Más color en el sitio: paleta extendida (coral, azul cielo, naranja legible y tonos suaves), un color por tipo de envío en la portada y la cotización, un color por paso en «Cómo funciona», íconos sobre fondos de color, brillos suaves de fondo y una franja con los colores del logo en la cabecera y el pie. Los colores de texto cumplen contraste AA en tema claro y oscuro.
- El sitio público queda solo para clientes: portada, cotización en línea, rastreo y sucursales. La operación (mapa con todos los envíos, lista, sistema) pasa al área del personal.
- Interfaz web nueva, más dinámica, en `web/` (React, TypeScript, Tailwind CSS, componentes al estilo shadcn/ui y Motion). Se compila a `interfaz/estatico/`, así que `python -m interfaz` sigue sin necesitar Node ni internet. Agrega: portada ilustrada con la costa caribeña de noche, mapa interactivo enlazado con las tarjetas de envíos, asistente de cuatro pasos con caja que se gira arrastrando, diagrama vivo de la máquina de estados para mover el envío, diagrama del bus de eventos con los avisos viajando a cada suscriptor, tema oscuro, navegación inferior en el teléfono e indicador «en vivo» con la hora de la última señal.
- Página principal con un carrusel de los tres tipos de envío (nacional, express, internacional): ilustración propia de cada uno, tarifas del catálogo y botón para cotizar con el tipo ya elegido. Avanza solo, se pausa al señalarlo y se puede detener; con movimiento reducido no avanza solo.
- Mapa de la red rediseñado: estilo sobrio con coordenadas, escala y sucursales; filtro por tipo, menú de capas, zoom y arrastre, ficha del envío al señalarlo y panel de sucursales que filtra sus rutas.
- Menús: «⋯» en cada envío (abrir, ver en el mapa, ver como cliente, copiar guía, simular recorrido), botón «Nuevo envío» con menú de tipos y paleta de búsqueda con ⌘K / Ctrl+K.
- Diseño de sitio web completo en lugar de panel con recuadros: barra de navegación superior (secciones, búsqueda, preferencias y botón «Nuevo envío» con menú de tipos), portada a todo el ancho con el carrusel, franja de cifras, secciones continuas para el mapa y los envíos (ahora en filas), y pie de página con rastreo por número de guía y enlaces. Reemplaza la barra lateral y la navegación inferior del teléfono.
- Nuevo diseño corporativo claro: tema claro por defecto, portada editorial con titulares grandes y la ilustración enmarcada, sección «Cómo funciona», franjas alternas, cabecera blanca translúcida y apariciones suaves al hacer scroll. Movimiento revisado: curvas ease-out propias, respuesta al presionar botones, la paleta ⌘K abre sin animación y «reducir movimiento» conserva los fundidos.
- Mapa con más detalle y movimiento: países vecinos, líneas de costa, relieve con curvas de nivel, ríos Ulúa, Aguán y Patuca, rosa de los vientos y escala por tramos. Las rutas se trazan al cargar, una estela recorre cada ruta, las sucursales emiten una señal de radar, cada envío sale de su origen y se desliza por la ruta cuando cambia de estado, y el zoom se mueve con suavidad.
- Logo nuevo: una cinta de empaque que se dobla en Z (turquesa arriba, pliegue en sombra, naranja abajo) y termina en una flecha de entrega. Reemplaza la Z con estrella.

### Corregido
- El tema guardado se aplica desde `tema.js` en lugar de un script dentro del HTML, para cumplir la política de seguridad.
- `requirements.txt` limita `opentelemetry-api` a menos de 1.46, que rompe FastAPI 0.165 al importarse.
- Interfaz web: `requirements.txt` incluye `websockets`. Sin esa librería uvicorn rechazaba `/ws`, la pantalla se quedaba en «Reconectando…» y no llegaban cambios en vivo.

### Cambiado
- Interfaz web: logo nuevo (la Z es una ruta que termina en una estrella de la bandera), tipografía Archivo incluida en el proyecto, mapa de Honduras con los envíos en camino, ilustraciones de vehículos por tipo de envío, caja en perspectiva que cambia con las medidas, vehículo que avanza en el rastreo, contadores animados y cinco estrellas al entregar un envío. Respeta la opción de reducir movimiento del sistema (#22).

### Agregado
- Interfaz web (`python -m interfaz`, FastAPI): panel de envíos, nuevo envío con cotización en vivo, rastreo, detalle con cambios de estado y simulación de recorrido, y monitor del módulo de respuesta con simulación de caída del servicio de SMS (#20).
- Suscriptor `TransmisorEnVivo`: reenvía cada cambio de estado a las pantallas abiertas por WebSocket.
- `GestorEnvios.listar()` para mostrar todos los envíos.
- `requirements.txt` (solo para la interfaz) y 12 pruebas nuevas en `tests/test_interfaz.py`; GitHub Actions instala las dependencias.

## [2.0.0] - 2026-11-10

Segundo Parcial: módulo de respuesta en tiempo real y gestión de configuración.

### Agregado
- Estrategia de ramas y flujo de revisión en `CONTRIBUTING.md`, plantilla de pull request y pruebas automáticas con GitHub Actions (#1).
- Reintentos de notificaciones con espera exponencial y cola de fallidos que se puede reprocesar (#2).
- Circuit breaker por suscriptor: tras 5 fallos seguidos deja de llamar al servicio durante 30 s y luego prueba una llamada (#3).
- Cuatro trabajadores entregan eventos en paralelo; los de una misma guía siempre van al mismo trabajador para conservar su orden (#4).
- Cambios de estado simultáneos sobre un mismo envío desde varios hilos: un candado por guía evita estados corruptos y `publicar()` se puede llamar desde otro hilo (#5).
- Outbox en disco (JSON Lines): los avisos pendientes sobreviven a un reinicio y al arrancar solo se reenvían a los suscriptores que no los recibieron (#6).
- Métricas de latencia de entrega (promedio, p95 y máxima en ms) en `estadisticas` y método `salud()` que reporta «degradado» si algún circuito está abierto; la demostración las imprime (#7).
- Regla para pull requests apilados en `CONTRIBUTING.md` (#16).

### Cambiado
- `CambioEstado` tiene un `id` único, que usa el outbox para anotar entregas (#6).
- 78 pruebas automáticas, que corren en Python 3.11 y 3.13.

### Corregido
- La prueba del circuit breaker en el bus fallaba en Python 3.11 con varios trabajadores; ahora fija un trabajador porque cuenta llamadas exactas (#4, commit 396794f).
- Los PR apilados #8 a #14 se unieron de arriba hacia abajo y el módulo no llegó a `main`; los issues #2 a #7 se reabrieron y el PR #15 lo integró (#16 agrega la regla para que no se repita).

## [1.0.0] - 2026-11-04

### Agregado
- Clases del dominio: Usuario, Cliente, Empleado con roles, Paquete, Seguro, RegistroRastreo, ServicioExterno, Sucursal, Bodega y Vehiculo.
- Tarifas en `zyntra/datos/tarifas.json`, en lempiras (HNL), con `Decimal`.
- Factory Method: un creador por tipo de envío que valida los datos antes de crearlo.
- Decorator: costo base más capas de seguro y manejo frágil.
- State: una clase por estado del envío, incluido «Retenido en aduana» solo para internacionales.
- Observer: bus de eventos asíncrono con cola limitada y tiempo límite por suscriptor.
- GestorEnvios como punto de entrada que une los patrones.
- Demostración ejecutable y 48 pruebas automáticas.
- Diagramas UML en `docs/uml` (antes, dominio, cada patrón, estados, secuencia, después y arquitectura) y una prueba que verifica que coinciden con el código.

### Cambiado
- La clase original se movió a `legado/` y sus pruebas de caracterización confirman que la v1.0 da los mismos costos y transiciones.
- El peso del envío es la suma de sus paquetes y se cobra el peso volumétrico cuando es mayor.
- El recargo frágil se cobra por cada paquete frágil.

### Corregido
- El costo ya no pierde los centavos (la v0.1 los truncaba con `int`).
- Un tipo o estado mal escrito ya no pasa en silencio: son enums.
- No se pueden crear envíos con peso negativo, sin paquetes o sin número de guía.

## [0.1.0] - 2026-11-04

### Agregado
- Versión inicial: clase `Envio` con datos, cálculo de costo y cambios de estado.
