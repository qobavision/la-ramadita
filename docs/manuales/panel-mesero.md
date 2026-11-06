# Panel Mesero

Módulos M06 (mesas y atenciones) y M07 (pedidos). Interfaz mobile-first existente.
No incluye los paneles de Cocina ni Caja.

## Flujo de atención y pedidos

1. El Mesero consulta el turno actual, las zonas/mesas reales y la carta vigente del ámbito del turno (RESTAURANTE o POLLERIA). No elige otra carta.
2. Mesa libre: crea una atención `MESA` con `mesaId` y `cantidadComensales`. El mesero sale del JWT. La mesa pasa a `OCUPADA`. No puede haber dos atenciones abiertas en la misma mesa.
3. Para llevar: atención `PARA_LLEVAR` con `mesa_id` NULL. El nombre del cliente se guarda al enviar, con inicial mayúscula por palabra y el resto en minúsculas (p. ej. `jUaN péREZ` → `Juan Pérez`). Se normaliza en frontend y backend.
4. Código visual `#015`: se deriva de `atencion_id`. No hay columna de código.
5. P1, P2, P3… son `comensal_numero` en cada línea. No hay entidad cliente.
6. Una atención tiene muchos pedidos. Cada envío a cocina es un pedido distinto de la misma cuenta.
7. El precio se toma de la carta vigente en backend y queda histórico en `pedido_detalle.precio_unitario`.
8. Menú criollo: segundo + entrada (`padre_id`). El precio conjunto sale de la sección `MENU_CRIOLLO`.
9. Producto `AGOTADO`: no seleccionable en pantalla y rechazado en backend.
10. Total de la atención: solo líneas `ACTIVO` de pedidos no `CANCELADO`.

Los apartados corresponden a la carta vigente del turno: Restaurante usa Criollo, Ejecutivo, Marinos y Bebidas; Pollería usa Brasa, Chifa, Combos y Bebidas. Se muestran los apartados que tienen productos en esa carta, incluidos los agotados (que no se pueden añadir). Si la carta está vacía, se conservan los apartados de su unidad. Los platos de Pollería se cobran con su propio precio de carta.

## Borrador persistente

El primer producto crea un pedido real `BORRADOR` en SQL Server (`dbo.pedidos` + `dbo.pedido_detalle`).

Mientras es borrador se puede agregar, quitar, cambiar cantidad, comensal y observación. Los cambios se guardan por HTTP. Se permite dejar el borrador vacío; no se puede enviar vacío.

Al recargar o volver a la mesa, el frontend lee la atención y reconstruye el borrador y las líneas enviadas. No usa localStorage.

**Enviar cocina** pasa ese mismo pedido a `ENVIADO_COCINA` (con `fecha_envio`). El siguiente producto abre un borrador nuevo en la misma atención.

El reloj de Mesas comienza con el primer envío a cocina, no al abrir una atención o agregar un borrador. La API expone `primerEnvioEn` en milisegundos UTC; cocina usa el mismo origen. Los adicionales no reinician ese tiempo. Antes del primer envío no se muestran minutos. Si una mesa pertenece a otro mesero y no se conoce su atención, no se inventan cero personas ni cero minutos. El reloj de Mesas sigue corriendo hasta cerrar la atención (el de Cocina se fija al Pedido terminado).

Estados de ficha en el salón:

| Vista | Cuándo |
| --- | --- |
| Libre | Mesa disponible. |
| Ocupada | Atención abierta, aún sin envío pendiente de cocina. |
| Esperando pedido | Hay envíos que cocina no ha confirmado con Pedido terminado. |
| Por cobrar | Cocina confirmó todos los envíos activos (`PENDIENTE_PAGO`). |

Menú ejecutivo: el precio de la cuenta sale de la fila de menú de la carta (no del plato a S/ 0). Menú criollo: precio de `MENU_CRIOLLO` en el segundo + entrada.

Cocina agrupa envíos en una tarjeta. Iniciar preparación registra al cocinero y bloquea la anulación; los adicionales en proceso conservan responsable. Los checks avisan al mesero; el conjunto se confirma con Pedido terminado. Tras eso la mesa pasa a Por cobrar. Un adicional posterior vuelve cocina a Nuevo y el salón a Esperando pedido.

## Salir de una atención sin consumo

Al salir de una mesa mediante la navegación de la aplicación (incluido volver atrás), se libera automáticamente si no quedan productos activos ni borradores. Incluye quitar todo del borrador o anular todos los envíos mientras estaban pendientes, antes de preparar. Se esperan los guardados y el backend vuelve a comprobarlo bajo el mismo bloqueo que usan enviar, iniciar preparación y anular. Se conserva la atención cerrada, con fecha de fin e historial.

Si quedan productos en borrador, pendientes, en preparación o listos, la mesa sigue ocupada. Una preparación iniciada no admite anulación directa ni cierre sin consumo. Recargar, cerrar el navegador o perder conexión no ejecuta la liberación. No se incorpora un botón Liberar mesa.

La misma comprobación se aplica al salir de un pedido para llevar sin consumo, incluidos envíos anulados antes de preparar: se cierra la atención y desaparece del listado operativo, conservando fecha e historial. Si hay productos activos o en borrador, se conserva. La ruta espera la apertura y los guardados pendientes; recargar o cerrar el navegador no ejecuta este cierre.

En el listado Pedidos, solo la etiqueta Sin enviar usa rojo suave. Comparte la misma regla de tipografía que Ocupada en Mesas (familia heredada, 10 px y peso 700). La ficha conserva su fondo blanco y borde gris originales.

La flecha de regreso y el regreso después de enviar respetan el punto de entrada: desde Mesas vuelve a Mesas; desde Pedidos vuelve a Pedidos, incluso cuando la atención pertenece a una mesa. La ruta conserva `origen=pedidos` para mantenerlo al recargar. Los pedidos para llevar vuelven a Pedidos también al abrirlos directamente.

Las fichas usan una columna en celular, dos desde 768 px y tres desde 1280 px. Las columnas internas y sus filas pueden reducirse para que los textos largos se acorten con puntos suspensivos dentro del borde, sin ampliar la tarjeta. En escritorio tienen más espacio interior y el título es mayor.

## Permisos

| Rol | Consulta operativa (turno, mesas, carta vigente) | Atenciones / pedidos |
| --- | --- | --- |
| MESERO | Sí | Solo las suyas del turno actual. Crear, editar borrador, enviar y cancelar pendiente. |
| SUPERVISOR | Sí | Todas las atenciones abiertas del turno. |
| ADMINISTRADOR | Sí | Todas. Puede operar el panel Mesero con su misma cuenta. |

MESERO no administra horarios, zonas, productos, cartas, recetas, inventario ni cobra.

Otro mesero recibe 403 si intenta leer o modificar una atención ajena. La cuadrícula muestra el estado de mesas ajenas, pero no su consumo.

## Cancelar o cambiar un plato enviado

Nunca se borra físicamente un detalle enviado.

- `estado_cocina = PENDIENTE` y `estado_item = ACTIVO`: el Mesero puede anular con confirmación. Pasa a `CANCELADO`. Si hay entrada hija, se cancela también.
- Platos en `EN_PREPARACION` o `PREPARADO`: no se ofrece Anular. El backend responde HTTP 409 aunque la pantalla esté desactualizada. No hay autorización excepcional implementada para platos.
- Bebidas: todas las de categoría `BEBIDA`, incluidas botellas, chicha y limonadas, conservan Anular mientras su envío esté pendiente o en preparación, incluso con check individual. Al confirmar Pedido terminado desaparece Anular también para bebidas y el envío queda bloqueado aunque haya adicionales posteriores. Se usa la misma confirmación. La atención debe seguir abierta y la línea no puede tener cobros registrados. El backend informa `bebida` y el frontend conserva si el envío ya fue confirmado para aplicar el límite sin depender del nombre ni de la agrupación visual.
- El reemplazo (p. ej. Ají de Gallina) entra al borrador actual o a uno nuevo si el pedido ya se envió.

Cada cancelación escribe en `dbo.pedido_historial` (tabla de V1):

- `tipo_evento = CANCELACION`
- detalle, usuario, motivo, fecha UTC
- estado anterior `ACTIVO` → `CANCELADO`
- cantidades anterior y nueva (sin cambiar cantidad)

El total deja de incluir esa línea.

Al anular todas las bebidas de un envío pendiente o en preparación, este queda cancelado. Si no queda ningún consumo activo ni borrador, la salida conserva el cierre sin consumo y libera la mesa. Con otros productos activos, la atención continúa. Los envíos confirmados como terminados conservan su consumo para Caja.

## Endpoints (`/api/v1`)

Consulta (MESERO, SUPERVISOR, ADMINISTRADOR):

- `GET /turnos/actual`
- `GET /zonas`
- `GET /mesas`
- `GET /cartas/vigente?ambito=RESTAURANTE\|POLLERIA`

Operación:

| Método y ruta | Uso |
| --- | --- |
| `POST /atenciones` | Crea atención mesa o para llevar. |
| `GET /atenciones` | Lista filtrada por rol. |
| `GET /atenciones/{id}` | Atención, borrador, envíos y total. |
| `PATCH /atenciones/{id}` | Nombre / comensales. |
| `POST /atenciones/{id}/salida` | Cierra una atención sin consumo, incluidos envíos anulados antes de preparar; libera mesa cuando corresponde y valida acceso. |
| `POST /atenciones/{id}/pedidos` | Crea o reutiliza el borrador. |
| `PUT /pedidos/{id}` | Edita solo BORRADOR. |
| `POST /pedidos/{id}/envio` | Pasa el borrador a ENVIADO_COCINA. |
| `POST /pedidos/{id}/detalles/{detalleId}/cancelacion` | Cancela línea pendiente. Cuerpo: `{ "motivo": "..." }`. |

Ejemplo de guardado de borrador:

```json
{
  "enviar": false,
  "lineas": [
    { "productoId": 11, "cantidad": 2, "observacion": "Sin ají", "comensalNumero": 1 }
  ]
}
```

## SQL Server

Tablas usadas: `zonas`, `mesas`, `atenciones`, `pedidos`, `pedido_detalle`, `pedido_historial`, `productos`, `cartas`, `carta_detalle`, `turnos`, `usuarios`.

Flyway (sin tocar migraciones ya ejecutadas):

- V15: `nombre_cliente`, `cantidad_comensales`, `comensal_numero`
- V16: campos de preparación en cocina
- V17: `atenciones.zona_despacho_id` (afiliación de para llevar)

Esquema controlado por Flyway. `spring.jpa.hibernate.ddl-auto=validate`.

## Pruebas

Backend: SQL Server real cubre borrador, envío, adicionales, salida sin consumo, visibilidad por rol, cancelación, Por cobrar al Pedido terminado, reabrir con adicional e iniciar cocina tras listo. Frontend: salón, carta, cocina (zonas, filtros, agrupación, notas, pantalla completa). `ddl-auto=validate`. Advertencia de presupuesto en `panel-layout.scss` (sidebar) se mantiene.

## Pendiente para Caja / inventario

- Cobrar, liberar mesa con consumo, comprobantes
- Descuento de inventario al preparar
- Autorizar anulación de un plato ya preparado
- Auto-listo de aguas y gaseosas
