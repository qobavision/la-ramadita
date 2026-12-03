# Panel Cocina

Módulo M08. Tablero operativo en `/cocina`. Una sola pestaña de menú (**Cocina**). No hay pestaña de carta ni historial en esta etapa.

Abrir con rol COCINA, función temporal COCINA o ADMINISTRADOR. `/cocina/pedidos` redirige al mismo tablero.

Conectado a pedidos reales (REST + WebSocket). Paleta del Mesero en vista normal; pantalla completa usa el azul del sidebar.

## Qué ve el cocinero

Una **tarjeta por atención** (mesa o para llevar), con todos los envíos en una lista. No se mezclan atenciones cerradas.

Estados de la tarjeta:

| Estado | Color | Cómo se llega |
| --- | --- | --- |
| Nuevo | rojo | Hay envíos a cocina pendientes de iniciar. |
| En proceso | anaranjado | Iniciar preparación, o al menos un plato activo ya marcado como preparado sin confirmar el conjunto. |
| Listo | verde | El cocinero pulsa **Pedido terminado** (API `/listo`). |

Cabecera compacta (tres líneas): mesa o «Para llevar»; tiempo desde el primer envío; mesero y estado (sin punto); cocinero y número de pedido. No se repite el nombre de la zona en la tarjeta: ya está en el filtro.

Platos:

- Misma receta, misma nota y mismo estado de cocina se **agrupan** (`2× Arroz con mariscos`).
- Una observación distinta (p. ej. «Sin ají») queda en **otra fila**.
- Notas: texto `Nota: …` en morado, sin icono de advertencia. No se muestra la etiqueta Adicional.
- Anulados se quedan al **final** de la lista, tachados, «Cancelado · No preparar». No desaparecen de la tarjeta.
- La tarjeta tiene altura fija; si hay muchos platos, la lista hace scroll interno.

Acciones:

- **Iniciar preparación**: toma los envíos **nuevos** de esa atención (no vuelve a abrir los ya listos). Registra cocinero y bloquea la anulación directa de platos. Las bebidas (`BEBIDA`) se pueden anular desde Mesero mientras su envío esté pendiente o en preparación, incluso si tienen check individual. Confirmar Pedido terminado bloquea también las bebidas. Cocina recibe la actualización y conserva la línea cancelada en el historial.
- Checks opcionales: marcan el plato (y su entrada) y avisan al mesero. El último check **no** cierra la tarjeta.
- **Pedido terminado**: confirma el conjunto y marca lo activo que faltaba. Pasa a **Listo para recoger**.
- Tras Listo, un adicional vuelve la tarjeta a **Nuevo** sin borrar lo preparado ni reiniciar el reloj. Hay que iniciar de nuevo solo el envío nuevo; los envíos ya `PREPARADO` no bloquean ese inicio.

No hay botón de entrega del mesero. No se revierten checks. Las bebidas (agua, gaseosa, jugos) se marcan a mano; no hay auto-listo por categoría.

Los cuadrados de check no se muestran antes de Iniciar preparación. En preparación y en Listo para recoger se muestran con su comportamiento habitual.

## Filtros

- **Combo Pedidos:** Todos (por defecto), Pendientes, Para llevar, Listos.
- **Píldoras de zona:** nombres reales de zonas activas (Sala principal, Terraza, Barranco, las que configure supervisión). No hay zona ficticia «Para llevar» ni «Todas las zonas».
- Vista normal: KPI Nuevos / En proceso / Listos / **Total de pedidos**.
- Pantalla completa: sin Total; Nuevos, En proceso y Listos al centro. El combo y las zonas se mantienen.

Orden del tablero: pendientes por antigüedad (el más viejo primero). Los **listos van al final**, y entre listos el **más reciente primero**.

## Para llevar y zonas

Un para llevar **no tiene mesa**. Mientras está Nuevo (`zona_despacho_id` vacío) aparece en **todas** las zonas.

El primer **Iniciar preparación** envía la zona en la que está el cocinero (`POST …/preparacion` con `{ "zonaId": … }`). La atención queda afiliada (`atenciones.zona_despacho_id`, V17). En las demás zonas deja de verse. Un adicional posterior no cambia esa afiliación.

El filtro **Para llevar** muestra los takeaway visibles en la zona actual (libres o ya afiliados a ella).

## Vista normal vs pantalla completa

- Normal: sidebar, título Cocina, avatar y correo, KPI de cuatro tarjetas. Alto de comandas fijo (~430 px) para que quepan varias en el ancho. Botones Iniciar / Pedido terminado en rojo y naranja **suaves**.
- Completa: solo el monitor (azul `#1a2744`), reloj de Lima, tres indicadores, filtros. El alto de las tarjetas lo marca la pantalla para ver **cuatro columnas y dos filas**. Botones de acción fuertes (rojo / naranja relleno). Esc o el control flotante salen.

## Tiempo

Misma marca que Mesas: primer `fecha_envio` en UTC. Cocina muestra `mm:ss` y, al confirmar Pedido terminado, fija el tiempo de preparación. Mesas sigue contando hasta cerrar la atención (pago).

## Aviso sonoro

- El control de sonido es un botón flotante de solo icono, justo encima del de pantalla completa. El altavoz indica si está activo o silenciado; al pulsarlo se activa o desactiva. Al activar se escucha un doble tono de prueba. Tras recargar o volver a abrir el panel se activa de nuevo con un clic, como requieren los navegadores para reproducir audio.
- Un pedido nuevo o un adicional con platos activos por preparar en la zona seleccionada emite un doble tono breve. Los para llevar sin zona asignada avisan en todas las zonas, igual que sus tarjetas.
- No hay notificación emergente. Funciona en vista normal y pantalla completa, incluso con el filtro Listos seleccionado, y genera el audio localmente sin Internet.
- La primera carga no suena por pedidos anteriores. Los checks, anulaciones, cambios de estado, filtros y reconexiones sin envíos nuevos tampoco repiten el sonido. Varias llegadas simultáneas se agrupan para evitar tonos superpuestos.
- El panel debe permanecer abierto y el dispositivo con volumen. Si el navegador suspende el audio, se puede volver a activar desde el mismo control.

## API (`/api/v1`)

| Método y ruta | Acción |
| --- | --- |
| `GET /cocina/atenciones` | Turno, zonas activas y tarjetas. |
| `POST /cocina/atenciones/{id}/preparacion` | Iniciar envíos nuevos. Cuerpo opcional `{ "zonaId": n }` para afiliar para llevar. |
| `POST /cocina/atenciones/{id}/detalles/{detalleId}/preparado` | Check. |
| `POST /cocina/atenciones/{id}/listo` | Pedido terminado. |
| `POST /pedidos/eventos/conexion` | Pase para `/ws/pedidos`. |

Los IDs de ruta son de **atención**. `puedeOperar` es false si otro cocinero tomó la mesa (ADMINISTRADOR sí opera).

Migraciones: V16 (preparación en cocina), V17 (`zona_despacho_id`). No modificar V1–V16.

## Pendiente

- Auto-listo de aguas y gaseosas (no jugos).
- Pestaña Carta / agotados para el cocinero.
- Cobro (Caja), inventario al preparar e impresión de comandas.
