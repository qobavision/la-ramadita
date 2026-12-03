# Panel Caja · M09/M10 conectado a SQL Server

La propuesta visual aprobada está integrada con Spring Boot y SQL Server. Los datos operativos se consultan en `/api/v1/caja`: no hay cuentas, pagos ni cierres simulados en el frontend. Recargar conserva lo persistido. La emisión de boleta sigue siendo **simulada, sin envío a SUNAT ni cobros bancarios automáticos**. El DNI conserva el autocompletado de muestra autorizado para esta etapa.

## Pantallas

1. **Mi caja** (`/caja`): primera pantalla. Fondo, recaudación por método, efectivo esperado, actividad, entradas/salidas y arqueo. Entrada / salida usa botón secundario y Cerrar caja usa azul primario.
2. **Cobros** (`/caja/cobros`): atenciones del turno que Cocina confirmó como terminadas. Buscador por mesa o cliente para llevar; filtros Todas, Mesas y Para llevar. Mesas, consumo y cobro ocupan tres anchos equivalentes a los KPI; las dos últimas partes comparten tarjeta.
3. **Comprobantes** (`/caja/comprobantes`): boletas emitidas del turno consultado. Búsqueda por número, mesa, cuenta, nombre o DNI; consulta e impresión de copia. No mezcla precuentas ni añade Pagado como columna redundante.

`/caja/control` redirige a Mi caja; las antiguas rutas Pagos, División y Alertas redirigen a Cobros. No hay controles para editar pedidos ni acciones de cocina en Caja.

## Recorrido para probar

1. Iniciar sesión como cajero, función temporal CAJA o ADMINISTRADOR. En **Mi caja**, abrir con el efectivo inicial para dar vuelto. Cada identidad tiene su propia sesión de caja, con una sola apertura simultánea.
2. Desde Mesero, abrir una mesa o un pedido para llevar, agregar productos y **enviar a cocina**. Los borradores no llegan a Cobros.
3. En Cocina, **Iniciar preparación**, marcar checks si se desea y confirmar **Pedido terminado**. El último check por sí solo no habilita el cobro.
4. La atención cambia a **Por cobrar** y aparece automáticamente en Caja mediante el WebSocket de pedidos. Un adicional enviado vuelve la atención a Cocina hasta confirmar todo de nuevo.
5. Abrir **Precuenta** e imprimir el consumo actualizado. No registra pago ni libera mesa. Si existe un borrador con productos sin enviar, el backend exige que el mesero lo revise antes de cobrar.
6. Cobrar el saldo completo o desplegar **Pagar por productos**. Se puede combinar Efectivo, Yape, Plin, Tarjeta y Transferencia. Recibido se refiere solo al efectivo; el sistema calcula el vuelto.
7. Confirmar genera una boleta persistida. El pago por productos deja el resto pendiente. Cuando el saldo llega a cero, la misma transacción cierra la atención y libera la mesa; Mesero y Cocina reciben la actualización.
8. Recargar o volver a Comprobantes conserva pagos y boletas. Entrada / salida registra movimientos reales en SQL, y cerrar caja conserva el arqueo y el responsable.

El backend debe estar actualizado y el frontend usar `npm start`, cuyo proxy reenvía `/api` y `/ws`. Las variables locales `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` y `JWT_SECRET` se reutilizan sin escribir secretos en el repositorio.

## Contratos HTTP

Todos requieren sesión autenticada y autorización CAJA/ADMINISTRADOR o función temporal CAJA validada por el servicio. Un mesero sin esa función recibe 403. Cada cajero solo puede abrir, mover y cerrar su propia caja.

| Método y ruta | Resultado |
| --- | --- |
| `GET /api/v1/caja` | Estado del turno, cuentas, cobros, boletas, sesión, movimientos y cierres propios |
| `POST /api/v1/caja/sesiones` | Abrir con `fondo` |
| `POST /api/v1/caja/sesiones/{id}/movimientos` | `tipo` Ingreso/Egreso, `importe` y `motivo` |
| `POST /api/v1/caja/sesiones/{id}/cierre` | `contado` y `observacion` cuando hay diferencia |
| `GET /api/v1/caja/cuentas/{id}/precuenta` | Copia actual del consumo, total, pagado y saldo |
| `POST /api/v1/caja/cuentas/{id}/cobros` | Confirmar medios/productos con `claveOperacion` UUID y emitir una boleta |

DTO: importes enteros en céntimos e instantes UTC como milisegundos; la pantalla presenta soles y hora de Lima. El servidor obtiene usuario, turno, precios históricos y estado desde SQL, sin confiar en nombres de cajero, precios ni totales del navegador.

## Integridad de cobros

- Transacción única para cobro, medios, aplicaciones por producto, boleta, cierre de atención y liberación de mesa. Ante fallo se revierte todo.
- Bloqueo pesimista del usuario para serializar operaciones sobre su caja y de la atención para que dos cajeros no cobren el mismo saldo simultáneamente.
- Clave de operación única y huella de la solicitud: un reintento válido devuelve la boleta original, incluso después del cierre de caja. Reutilizar la clave con datos distintos se rechaza. La UI bloquea envíos simultáneos y conserva la clave tras un fallo de red.
- El UUID también funciona desde HTTP de la LAN, sin depender de `crypto.randomUUID`, que exige contexto seguro.
- No se aceptan adelantos arbitrarios: el importe debe coincidir con todo el saldo o con unidades completas de los productos elegidos. Se validan cantidades pendientes, suma de medios, DNI y efectivo recibido.
- Los pagos por productos emiten boletas independientes. La boleta final contiene únicamente el consumo restante. No se vuelve a cobrar ni facturar lo pagado.
- Se reutiliza `pago_detalle` para distribuir el importe por producto y medio. Si una unidad se cubre entre dos medios, la distribución es monetaria; las cantidades pendientes se obtienen del precio histórico y la suma aplicada.
- Menús con entrada: la entrada se muestra en la descripción del producto principal y no se cobra dos veces su precio.

## Sesiones y arqueo

**Efectivo esperado = fondo inicial + cobros en efectivo + entradas − salidas.** Yape, Plin, tarjeta y transferencia no aumentan el dinero del cajón. El vuelto no se registra como un egreso adicional: ya está descontado del efectivo neto cobrado.

Un egreso no puede superar el efectivo disponible. Las entradas/salidas guardan importe, motivo, usuario, fecha y hora. El cierre guarda fondo, esperado, contado, diferencia calculada por SQL, observación y usuarios de apertura/cierre. Si el conteo difiere, se exige explicar el motivo.

Cerrar bloquea nuevos cobros y movimientos. La vista operativa queda en cero y muestra un único aviso verde con Contado y Diferencia, sin vencimiento y con X. Poner la vista en cero no elimina registros SQL. Abrir otra sesión conserva todo el historial. La apertura de caja es distinta de abrir turno; el turno no se puede finalizar con cajas abiertas.

## Boletas, impresión y DNI

Serie simulada `B001`. El correlativo se obtiene de una secuencia SQL Server y no se reutiliza, incluso si una transacción posterior se revierte. Es normal que existan saltos en pruebas. La boleta guarda una copia JSON de productos, cantidades, precios, unidad, comprador, cajero, medios, recibido/vuelto e impuesto incluido. Renombrar un producto después no altera una reimpresión.

La tasa de la simulación se configura en backend con `BOLETA_IMPUESTO_PUNTOS_BASICOS` (predeterminado ilustrativo 1800 = 18%). No determina el régimen fiscal de La Ramadita. No se inventan RUC, dirección fiscal, autorización o QR tributarios. La tasa y la emisión real se deben definir antes de cualquier integración SUNAT.

El DNI con ocho dígitos obtiene un nombre estable de una lista local de 50 nombres simulados; se puede editar o dejar vacío para Consumidor final. No consulta RENIEC ni valida que el documento exista. La consulta real requiere un servicio autorizado y credenciales en backend, con entrada manual disponible si no hay Internet.

Boleta y precuenta imprimen un documento aislado de 80 mm, sin sidebar ni otras cuentas, escapando los textos introducidos. Reimprimir no registra otro cobro. Los botones permanecen visibles aunque el documento requiera desplazamiento interno. No se ha probado una impresora física.

## Migración y validación

`V18__caja_cobros_y_boletas.sql` reutiliza las tablas financieras de V1. Añade el grupo `caja_cobros`, vínculo desde pagos y comprobantes, clave única de operación, copia de boleta, secuencia de numeración e índice que impide dos cajas abiertas del mismo usuario. Se revisó `origin/develop` antes de elegir V18. No se modifican migraciones previas.

- Backend: **240 pruebas aprobadas**, incluidas 15 nuevas contra SQL Server con datos revertidos por escenario. Cubren Mesero→Cocina→Caja, precuenta sin pago, pago mixto, productos/saldo, reintentos, persistencia, arqueo, permisos, función temporal y bloqueo de cierre del turno.
- Frontend: **138 pruebas aprobadas**, incluidas 13 de Caja. Cubren lectura HTTP, saldo y cantidades, precuenta, cobro/refresco, reintento tras fallo de red, bloqueo simultáneo, cierre en cero, respuestas fuera de orden, WebSocket, conservación del estado al actualizar identidad y UUID en LAN.
- Navegador Edge: cliente HTTP revisado con respuestas controladas del contrato (sin alterar cuentas reales): carga asíncrona, selección inicial, precuenta, cobro, boleta, historial entre rutas y cierre en cero, sin errores JavaScript. El recorrido contra SQL real se verifica en las pruebas del backend indicadas arriba.
- El diseño aprobado y sus ajustes de alineación se conservan. El build mantiene la advertencia previa de tamaño de `panel-layout.scss`.

Fuera de esta integración: emisión SUNAT, consulta real RENIEC, cobro automático en bancos/billeteras, facturas, correcciones/anulaciones de boletas, devoluciones y una nueva pantalla de supervisión financiera. Esas excepciones se han conversado, pero todavía no tienen acciones implementadas. Pantalla completa queda pendiente de definir.
