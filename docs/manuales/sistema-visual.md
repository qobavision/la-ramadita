# Sistema visual · La Ramadita

Fuente de verdad para rediseñar paneles. El referente aprobado es el **panel Mesero** (sidebar navy, contenido slate, acento azul). No copiar pantallas ajenas ni inventar módulos.

Cocina (M08) usa pedidos reales. Vista normal: paleta Mesero, KPI de cuatro tarjetas, comandas ~430 px, botones Iniciar / Pedido terminado en rojo y naranja suaves, notas moradas. Pantalla completa: monitor navy `#1a2744`, tres indicadores (sin Total), tarjetas 4×2, botones fuertes. Caja (M09/M10) conserva el diseño aprobado y está conectada a Spring Boot y SQL: Mi caja, Cobros y Comprobantes, en ese orden. Precuenta antes de pagar, cobro completo habitual y pago por productos en desplegable. La boleta sigue siendo simulada, sin SUNAT.

## Dónde aplica

Las fotos de productos se editan en los diálogos existentes de Recetas/Combos y Carta: vista previa, selección, reemplazo y quitar, con límites visibles. Mesero usa foto real o placeholder limpio; Cocina y Caja no incorporan imágenes. Véase [imágenes de productos](imagenes-productos.md).

| Superficie | Paleta |
| --- | --- |
| Login y pantallas públicas | Naranja de marca `#d85b2b` sobre crema (`:root`) |
| Todo lo que vive en `app-panel-layout` | Slate + azul del mesero (tokens dentro de `.panel`) |
| Logo del sidebar | Círculo naranja `#e45c2b` (única pieza naranja dentro del panel) |

## Color

| Token / uso | Valor |
| --- | --- |
| Fondo de página | `#f8fafc` |
| Superficie (tarjeta, diálogo, input) | `#ffffff` |
| Texto | `#0f172a` |
| Texto secundario | `#64748b` / `#94a3b8` |
| Línea | `#e2e8f0` |
| Acento / activo / botón primario | `#2563eb` (hover `#1d4ed8`) |
| Éxito / punto en vivo | `#10b981` |
| Alerta / badge numérico | `#ef4444` (rojo de marca del panel) |
| Sidebar | `#1a2744` |
| Ítem activo del sidebar | `#3b82f6` |
| Chip del pie (PANEL + fecha) | `#243352` |

No usar el verde bosque `#20251f` ni el naranja como color de navegación activa.

## Tipografía

Segoe UI / sistema. Títulos `800`, letter-spacing negativo suave. Cuerpo 13–14px. Rótulos de sección 10–13px, `uppercase`, `letter-spacing` amplio, color muted.

Fecha operativa: `es-PE`, zona `America/Lima`. Ejemplo: `Lunes 2 de noviembre`.

## Layout

- Desktop (≥1200px): sidebar 252px con textos. Arriba logo + “La Ramadita”. Menú con sección “Operaciones”. Pie: **PANEL {ROL}** en mayúsculas y la fecha. El correo **no** va en el sidebar (va junto al avatar del contenido).
- Si el administrador entra a Supervisión, Mesero, Cocina o Caja, «Volver a Administrador» queda a la izquierda de su nombre y abre Accesos operativos. En Mesero, Cocina y Caja no se repite el avatar de la página.
- Tablet / laptop (768–1199px): rail de 88px, solo iconos. Sin tarjeta de cuenta. Identidad (nombre + correo) en el encabezado del contenido.
- Celular (<768px): barra inferior clara en mesero; sidebar de otros paneles abajo. Encabezado compacto: título + avatar, sin nombre/correo/fecha extra.

Grid de contenido: máximo ~1500px, padding `clamp(18px, 3vw, 32px)`.

## Botones

| Tipo | Clase / patrón | Aspecto |
| --- | --- | --- |
| Primario | `.btn.btn-primary` | Azul `#2563eb`, radio ~12–16px, texto blanco, icono 16px a la izquierda |
| Secundario / ghost | `.btn.btn-outline-secondary` o `.lr-accion` | Gris, sin relleno fuerte |
| Icono de fila | `.lr-accion` | 32×32, fondo `#f1f5f9`, hover acento azul |
| Peligro | texto/icono rojo, confirmar en diálogo; no borrar en silencio |
| Píldora de filtro | `.ms-pisos` / `.lr-segmento` | Inactivo blanco + borde; activo azul relleno |

Nunca un botón primario naranja **dentro** de un panel.

## Formularios

- Labels `form-label`, inputs `form-control` / `form-select` (Bootstrap 5).
- Foco: borde `#2563eb` y anillo `rgba(37, 99, 235, 0.18)`.
- Buscador: `.lr-buscador` con icono a la izquierda.
- Validación de negocio también en backend. El frontend solo refleja el error.

## Diálogos / modales

Componente único: `app-dialogo`.

- Fondo oscuro semitransparente.
- Panel blanco, radio 20px, ancho 520px (o `ancho` 720px).
- Cabecera: eyebrow opcional + título + cerrar (icono).
- Cuerpo con el formulario. Acciones al pie del contenido (primario a la derecha).
- Escape y clic en el fondo cierran.
- Confirmaciones destructivas (archivar, cancelar línea) usan este mismo diálogo, no `window.confirm`.

Hojas del mesero (pedido, ticket) en móvil: panel inferior redondeado; en desktop, centradas.

## Tarjetas, tablas, vacíos

- Tarjeta: `.lr-tarjeta`, borde `#e2e8f0`, radio 16px, sombra corta.
- KPI: `.lr-kpi`; sin dato mostrar `—`, no inventar cifras.
- Tablas: `app-tabla-listado`. En móvil, las mismas filas como `.lr-tarjeta-fila`.
- Listas largas de Compras e Inventario: `app-paginacion`. El tamaño de página cabe en la ventana (menos filas en el celular).
- Vacío: `app-estado-vacio` / props `vacioTitulo` + `vacioDescripcion`. Texto operativo (“Todavía no hay…”), nunca filas de mentira.

## Sidebar (todos los paneles)

1. Logo circular naranja + nombre (oculto en rail).
2. Ítems con icono Lucide inline (`app-icono`). Activo: pastilla azul, chevron.
3. Badge de alertas: círculo rojo **sin** anillo negro.
4. Pie desktop: PANEL + fecha. Tablet: solo salir. Móvil mesero: pestaña Salir.

## Identidad del usuario

- Avatar con iniciales (YM).
- Desktop/tablet mesero: nombre + username al lado del avatar.
- Sidebar desktop: no repetir el correo.

## Datos de ejemplo

| Módulo | Estado |
| --- | --- |
| Mesero (M06/M07) | APIs reales. Sin alertas de muestra. Mesas ocupadas = atenciones abiertas en SQL. |
| Administrador | Dashboard, Reportes y Control de caja consultan Spring Boot y SQL Server. La hora pico muestra el horario en grande y, debajo, «Horario con más afluencia». Sin mesas: «—». Empleados, Usuarios y Accesos operativos siguen reales. Ver `propuesta-panel-administrador.md`. |
| Supervisor | APIs reales. Inicio muestra ventas, mesas, cajas y cocina del turno; si no hay movimiento, queda vacío. Compras e Inventario buscan y paginan sus listas. |
| Cocina | API y WebSocket reales. Zonas en píldoras, combo de estados, una pestaña Cocina. |
| Caja | Integrada con SQL: precuenta, cobro completo/por productos, medios combinados, boleta simulada imprimible, arqueo y control de caja. El pago completo cierra atención y libera mesa. |

## Prompt corto para un agente

> Rediseña esta pantalla con `docs/manuales/sistema-visual.md`. Sidebar y tokens ya están en `PanelLayout` y `.panel`. Usa `#f8fafc`, tarjetas blancas, primario `#2563eb`, diálogos `app-dialogo`, tablas `app-tabla-listado`. No inventes módulos. Cocina y Caja están conectadas a la API y SQL. Caja emite boletas simuladas y conserva historial; no rellenar con cuentas ficticias ni enviar a SUNAT. No cambies migraciones Flyway ejecutadas ni pongas credenciales.

## Archivos ancla

- Tokens de panel: `frontend/src/styles/_paneles.scss` (bloque `.panel`)
- Sidebar: `frontend/src/app/core/layout/panel-layout/`
- Mesero: `frontend/src/styles/_mesero.scss`
- Cocina: `frontend/src/styles/_cocina.scss`
- Caja: `frontend/src/styles/_caja.scss`, `docs/manuales/panel-caja.md`
- Diálogos y tablas: `frontend/src/styles/_datos.scss`
- Login (naranja): `frontend/src/styles.scss` `:root`
