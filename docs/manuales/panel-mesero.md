# Panel Mesero: borradores y cambios de platos

Módulos M06 (atenciones) y M07 (pedidos). Se conserva la interfaz móvil existente.
Esta entrega no implementa los paneles de Cocina ni Caja.

## Persistencia del borrador

Al agregar el primer producto, Angular registra un pedido con `estado = BORRADOR`
en `dbo.pedidos` y sus líneas en `dbo.pedido_detalle`. Los cambios de cantidad,
observación, comensal y productos se guardan automáticamente por HTTP, en orden.
Se permite quitar la última línea y conservar el pedido vacío en borrador.
No se permite enviar un borrador vacío.

El servicio frontend conserva el ID del borrador. Las ediciones usan ese ID.
El backend también reutiliza el borrador existente al recibir una creación para
la misma atención. Un bloqueo transaccional sobre la atención evita crear dos
borradores cuando llegan solicitudes simultáneas por estos endpoints.

Al recargar, el frontend obtiene las atenciones y sus pedidos desde SQL Server.
Al volver a una mesa vuelve a consultar su atención, salvo que tenga guardados
pendientes en ese momento. Reconstruye las líneas BORRADOR y las líneas enviadas
de esa respuesta. Los cambios locales todavía en vuelo se conservan durante una
recarga del listado. Los borradores no dependen de localStorage.

Enviar guarda la última edición y luego cambia el mismo pedido a
`ENVIADO_COCINA`, con `fecha_envio`. La pantalla evita dos envíos simultáneos.
El siguiente producto adicional crea un nuevo borrador en la misma atención.
Un error al guardar impide el envío y se muestra al usuario. Una recarga completa
del navegador solo puede recuperar lo que el servidor haya confirmado.

## Acceso a atenciones

- MESERO: el listado devuelve sus atenciones abiertas del turno actual.
- ADMINISTRADOR y SUPERVISOR: el listado devuelve todas las atenciones abiertas
  del turno actual. Pueden consultar una atención por ID sin el filtro de mesero.
- La lectura por ID, edición, creación de pedidos, envío y cancelación comprueban
  también la propiedad en backend. Otro mesero recibe HTTP 403.
- La cuadrícula conserva el estado de las mesas ajenas, pero no carga su consumo
  ni permite abrir una nueva atención sobre una mesa ocupada.

## Cancelar y reemplazar

En el ticket, una línea enviada pendiente muestra Anular y exige confirmación.
La operación cambia `estado_item` de ACTIVO a CANCELADO. Conserva el detalle, la
cantidad, el precio histórico y el estado de cocina. Si incluye entrada, cancela
también esa línea; todas las líneas afectadas deben continuar pendientes.

Cada detalle afectado genera una fila en `dbo.pedido_historial` con:

- `tipo_evento = CANCELACION`;
- ID del detalle y del usuario que ejecutó la acción;
- estados anterior ACTIVO y nuevo CANCELADO;
- cantidades anterior y nueva conservadas;
- descripción, motivo y fecha UTC del evento.

La modificación del detalle y el historial se ejecutan en la misma transacción.
El total de la atención se calcula con las líneas ACTIVO, excluyendo pedidos
CANCELADO. El frontend excluye las líneas anuladas de su total y cuenta.

El reemplazo se agrega con el flujo normal al borrador actual o a uno nuevo si
el envío anterior ya se confirmó. El detalle original nunca se sobrescribe.

Si el plato o su entrada ya están PREPARADO, el backend responde HTTP 409 y no
registra una cancelación. La autorización especial de supervisión queda pendiente
para una entrega futura; esta entrega no incorpora una excepción para preparados.

## Endpoints

Todos usan el prefijo `/api/v1` y mantienen la autenticación y roles existentes.

| Método y ruta | Comportamiento |
| --- | --- |
| GET `/atenciones` | Lista filtrada según el usuario autenticado, incluyendo pedidos y total. |
| GET `/atenciones/{id}` | Recupera atención, borrador y envíos; valida acceso. |
| PATCH `/atenciones/{id}` | Actualiza nombre/comensales; valida acceso. |
| POST `/atenciones/{id}/pedidos` | Crea o reutiliza el borrador; admite `enviar` por compatibilidad. |
| PUT `/pedidos/{id}` | Reemplaza únicamente detalles de BORRADOR; admite lista vacía. |
| POST `/pedidos/{id}/envio` | Envía el borrador no vacío y revalida disponibilidad. |
| POST `/pedidos/{id}/detalles/{detalleId}/cancelacion` | Nuevo: cancela una línea pendiente del pedido indicado. |

Ejemplo de guardado:

```json
{
  "enviar": false,
  "lineas": [
    { "productoId": 11, "cantidad": 2, "observacion": "Sin cebolla", "comensalNumero": 1 }
  ]
}
```

La cancelación acepta `{ "motivo": "Cambio solicitado por el cliente" }`.
Los precios se obtienen de la carta en backend, no del importe enviado por el celular.

## Verificación del 2 de noviembre de 2026

- `backend`: `.\mvnw.cmd test`: 194 pruebas correctas, sin fallos ni omisiones.
- Incluye 11 pruebas nuevas de integración con SQL Server real, recuperación
  después de vaciar la sesión JPA, edición de menús con entrada, segundo envío,
  permisos por usuario y turno, cancelación, totales, historial y conflicto HTTP.
- Cada prueba de integración revierte sus datos mediante una transacción de prueba.
- `frontend`: `ng.cmd test --watch=false`: 69 pruebas correctas en 16 archivos.
- Incluye recuperación desde HTTP con servicio nuevo, guardados rápidos en orden,
  error y reintento, envío, reemplazo y confirmación de cancelación en la plantilla.
- `ng.cmd build`: correcto. Advertencia existente: `panel-layout.scss` supera el
  presupuesto de 4 kB (5,90 kB). Ese SCSS no fue modificado.
- Se usó `ng.cmd` porque PowerShell bloquea el lanzador `ng.ps1` por su política
  de scripts. Compilación y pruebas necesitaron acceso fuera del entorno restringido.
- SQL Server 17.0 conectado; Flyway validó las 15 migraciones y confirmó versión 15.
- JPA inició correctamente con `spring.jpa.hibernate.ddl-auto=validate`.
- No se creó V16 ni se modificaron migraciones existentes.
