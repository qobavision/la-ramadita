# Panel Mesero

Módulos M06 (mesas y atenciones) y M07 (pedidos). Interfaz mobile-first existente.
No incluye los paneles de Cocina ni Caja.

## Flujo de atención y pedidos

1. El Mesero consulta el turno actual, las zonas/mesas reales y la carta vigente del ámbito del turno (RESTAURANTE o POLLERIA). No elige otra carta.
2. Mesa libre: crea una atención `MESA` con `mesaId` y `cantidadComensales`. El mesero sale del JWT. La mesa pasa a `OCUPADA`. No puede haber dos atenciones abiertas en la misma mesa.
3. Para llevar: atención `PARA_LLEVAR` con `mesa_id` NULL. El nombre del cliente se guarda al enviar.
4. Código visual `#015`: se deriva de `atencion_id`. No hay columna de código.
5. P1, P2, P3… son `comensal_numero` en cada línea. No hay entidad cliente.
6. Una atención tiene muchos pedidos. Cada envío a cocina es un pedido distinto de la misma cuenta.
7. El precio se toma de la carta vigente en backend y queda histórico en `pedido_detalle.precio_unitario`.
8. Menú criollo: segundo + entrada (`padre_id`). El precio conjunto sale de la sección `MENU_CRIOLLO`.
9. Producto `AGOTADO`: no seleccionable en pantalla y rechazado en backend.
10. Total de la atención: solo líneas `ACTIVO` de pedidos no `CANCELADO`.

## Borrador persistente

El primer producto crea un pedido real `BORRADOR` en SQL Server (`dbo.pedidos` + `dbo.pedido_detalle`).

Mientras es borrador se puede agregar, quitar, cambiar cantidad, comensal y observación. Los cambios se guardan por HTTP. Se permite dejar el borrador vacío; no se puede enviar vacío.

Al recargar o volver a la mesa, el frontend lee la atención y reconstruye el borrador y las líneas enviadas. No usa localStorage.

**Enviar cocina** pasa ese mismo pedido a `ENVIADO_COCINA` (con `fecha_envio`). El siguiente producto abre un borrador nuevo en la misma atención.

## Salir de una mesa sin consumo

Al salir de la pantalla de una mesa mediante la navegación de la aplicación (incluido volver atrás), se libera automáticamente si no quedan productos y nunca se envió un pedido a cocina. También aplica si el Mesero quitó todos los productos del borrador. Se espera a que terminen los guardados y el backend vuelve a verificarlo bajo el mismo bloqueo de atención que usan los envíos. Se conserva la atención cerrada, con fecha de fin, sin borrar historial.

Si quedan productos en borrador, la mesa sigue ocupada y se conserva el pedido. Si hubo algún envío a cocina, incluso si después se cancelaron todas sus líneas, la mesa requiere pago. Recargar, cerrar el navegador o perder conexión no ejecuta la liberación. No se incorpora un botón Liberar mesa.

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
- `PREPARADO`: HTTP 409. Queda para una autorización de supervisión posterior.
- El reemplazo (p. ej. Ají de Gallina) entra al borrador actual o a uno nuevo si el pedido ya se envió.

Cada cancelación escribe en `dbo.pedido_historial` (tabla de V1):

- `tipo_evento = CANCELACION`
- detalle, usuario, motivo, fecha UTC
- estado anterior `ACTIVO` → `CANCELADO`
- cantidades anterior y nueva (sin cambiar cantidad)

El total deja de incluir esa línea.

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
| `POST /atenciones/{id}/salida` | Libera solo la mesa vacía que nunca tuvo envíos; valida acceso. |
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

V15 (sin tocar V1–V14; no hubo V16):

- `atenciones.nombre_cliente`
- `atenciones.cantidad_comensales`
- `pedido_detalle.comensal_numero`

Esquema controlado por Flyway. `spring.jpa.hibernate.ddl-auto=validate`.

## Pruebas (2 nov 2026)

- `.\mvnw.cmd test`: 201 pruebas correctas. Incluye SQL Server real, borrador tras recarga de sesión JPA, edición, segundo envío, visibilidad por mesero vs admin/supervisor, cancelación, total sin líneas canceladas, historial y 409 en PREPARADO. La salida sin consumo prueba mesa vacía, borrador conservado, borrador vaciado, envíos cancelados, permisos y salida repetida sin afectar otra atención.
- `ng.cmd test --watch=false`: 82 pruebas correctas. Recuperación HTTP del borrador, edición, envío, segundo pedido, cancelación con confirmación y rechazo 409. Incluye navegación real al salir, apertura todavía en curso, guardados pendientes, reintento ante error y recarga sin liberación.
- `ng build`: correcto.
- Advertencia existente en `panel-layout.scss`: 6,37 kB frente al presupuesto de 4 kB. La liberación automática no modifica estilos.
- Flyway: 15 migraciones, versión 15. JPA validate OK contra SQL Server local.

## Pendiente para Cocina / Caja

- WebSocket y alertas reales
- Panel Cocina, marcar PREPARADO, estado `EN_PREPARACION`
- Autorizar cancelación de un plato ya preparado
- Descuento de inventario
- Caja, pagos, liberar mesas con envíos a cocina, comprobantes
- Excepción automática de bebidas
