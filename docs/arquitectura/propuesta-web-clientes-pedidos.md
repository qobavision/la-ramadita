# Ampliación futura: web, clientes y pedidos

**DESCARTADA POR AHORA.** Por decisión actual del usuario, web pública, clientes, Google Sign-In, pedidos web y delivery están fuera del alcance. Este archivo se conserva solo como antecedente histórico, no como requisito ni funcionalidad actual. El requisito vigente del profesor es 2FA/MFA TOTP para usuarios internos; véase [autenticación 2FA](../manuales/autenticacion-2fa.md). Las imágenes de Producto sí se implementaron por una solicitud independiente.

**Propuesta técnica de ampliación web, no implementada.** Auditoría de La Ramadita, 9 de noviembre de 2026. Actualización posterior aprobada: las imágenes de Producto se implementaron por separado con V19; véase el [manual de imágenes](../manuales/imagenes-productos.md). Web/clientes/pagos web siguen siendo propuesta.

## Base real revisada

- Angular usa rutas diferidas /admin, /supervision, /mesero, /cocina y /caja. La raíz actualmente redirige según la sesión; /login es el acceso interno.
- SecurityConfig exige autenticación salvo login interno y el handshake del socket, que usa un pase de un solo uso. JwtAuthenticationFilter verifica JWT HS256 y vuelve a cargar usuarios internos activos. El subject es el username; los permisos efectivos proceden de la base.
- Empleado y Usuario ya son entidades distintas. Motorizado existe como cargo, no como rol.
- Producto es vendible, puede tener receta o componentes. Carta contiene detalles, secciones, precio_dia, estado y vigencia por ámbito. No hay modelo de cliente, pedido web, promoción temporal ni entrega.
- Atencion exige turno y mesero internos, admite MESA o PARA_LLEVAR y registra apertura/cierre. Pedido exige usuario interno. No deben rellenarse esos vínculos con un empleado ficticio.
- Caja registra cobros, sus medios y aplicaciones, comprobantes con copia JSON y claves de operación únicas. El flujo actual permite cobrar después de Pedido terminado y cierra la atención al saldar.
- Cocina lista atenciones con fecha_fin nula, organiza envíos y usa responsable, zona, estados e historial. Esa condición impide conectar pedidos prepagados llamando sin más al cobro actual.
- La auditoría inicial encontró solo CARTA_ARCHIVOS_DIR y el espacio de imagen de Mesero. El trabajo posterior de imágenes ya agregó servicio/controlador, validación, almacenamiento local intercambiable y producto.imagen_clave (V19), con carga en Supervisor y consumo real en Mesero.

## A. Web pública y Angular

Mantendría **el mismo proyecto Angular**, con otro layout y rutas diferidas. La aplicación es pequeña y comparte catálogo, estilos y backend. Separarla ahora duplicaría configuración y mantenimiento; se podrá separar si crecen los equipos o el SEO lo requiere.

Cambiar la raíz actual por la página pública y conservar /login y todas las rutas internas existentes. Rutas propuestas: /, /menu, /promociones, /carrito, /cliente/login, /cliente/registro, /checkout y /mis-pedidos. No renombrar todos los paneles a /panel para acomodar una idea conceptual.

Crear dominios frontend publico, clientes, carrito y checkout. Reutilizar Icono, Dialogo, formularios, estilos y modelos de producto adaptados. No reutilizar el componente completo del pedido del Mesero: contiene mesa, turno y permisos internos.

El catálogo público requiere un DTO y endpoint propios de solo lectura, sin recetas, costos, proveedores ni funciones de edición. No volver público el controlador administrativo de productos. Catálogo y promoción por unidad; en primera versión, un carrito corresponde a una sola unidad para no mezclar turnos y responsables.

Local: Angular con proxy al backend y SQL Server local. Producción académica: build estático con fallback a index.html y API/configuración por entorno. Google requiere orígenes autorizados y un client ID; su documentación permite pruebas en localhost, que no equivale a habilitar cualquier IP HTTP de una tablet. [Configuración oficial de Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

## B. Clientes, Google y acceso local

Recomiendo clientes separado de empleados/usuarios y una segunda tabla cliente_identidades. Un cliente puede tener acceso LOCAL y GOOGLE sin tener dos historiales.

clientes: ID, nombre, correo normalizado único, correo verificado, celular opcional hasta checkout, fecha de registro, activo, fechas de actualización. No otorgar ninguno de los cinco roles laborales.

cliente_identidades: cliente_id, proveedor, identificador del proveedor, hash de contraseña solo para LOCAL, fecha de creación y último acceso. Unicidad de (proveedor, identificador); para GOOGLE guardar sub, no usar el correo como ID estable. En LOCAL vincular una credencial al cliente, sin duplicar el correo como identidad independiente.

Google Identity Services entrega una credencial que el backend debe validar: firma, audiencia propia, emisor y expiración; comprobar el contexto de autenticación y CSRF/nonce según el flujo elegido. Después emitir la sesión propia de cliente. No se necesitan permisos de Drive ni guardar tokens de acceso de Google para un simple inicio de sesión. [Verificación oficial](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

No fusionar cuentas automáticamente solo porque coinciden los correos. Si ya existe acceso LOCAL, pedir iniciar sesión o verificar la propiedad antes de vincular Google. No convertir una cuenta de empleado en cliente ni al revés. Normalizar mayúsculas y espacios del correo sin inventar equivalencias de puntos o alias.

Reutilizar el PasswordEncoder BCrypt para el registro local. Se necesitarán verificación de correo, recuperación de contraseña y tokens aleatorios de un solo uso guardados como hash, con vencimiento. Google no exige una contraseña local. Nunca crear una contraseña ficticia para clientes Google.

El filtro actual siempre busca el subject en usuarios: **no sirve sin adaptación para clientes**. Recomiendo cadenas de seguridad separadas por endpoints y un principal de cliente, con subject cliente:ID, audiencia y tipo de token verificables. Puede reutilizarse infraestructura de firma; no debe reutilizarse la búsqueda de username interno para resolver clientes. Las autoridades de cliente no satisfacen hasRole ADMINISTRADOR/CAJA/etc. El estado activo se valida también en backend.

Separar AuthClienteService e interceptor de cliente del AuthService interno; tokens con claves de almacenamiento distintas y enviados solo a su API. Una cookie HttpOnly sería una opción para cliente si se acompaña de protección CSRF y configuración SameSite/CORS adecuada. No mezclar a medias cookies con la política actual de CSRF deshabilitada.

## C. Clientes en Administrador

Encaja como sección nueva junto a Empleados y Usuarios. Listado paginado por nombre/correo/estado, forma de acceso (pueden ser ambas), registro, número de pedidos y detalle autorizado. Administrador activa/inactiva; esto no borra pedidos ni evidencias contables.

DTO de lectura explícito, nunca serialización directa de identidades: sin hashes, contraseñas, credenciales, tokens ni claves. Registrar actor, fecha y motivo de cambios de estado. No desactivar empleados al desactivar un cliente.

## D. Imágenes y archivos

**Estado actualizado:** las imágenes de Producto ya están implementadas con una clave en SQL y adaptador local. El modelo genérico archivos descrito debajo continúa como propuesta para QR/evidencias de la futura web; no fue necesario crear esa tabla para una foto por producto.

La imagen debe relacionarse con **Producto**, tanto para platos como bebidas y combos. La receta no es el propietario adecuado.

Propuesta: almacenamiento mediante una interfaz local/nube y una tabla archivos con clave opaca, tipo MIME validado, tamaño, propósito, dueño, fecha y visibilidad. Producto referencia su imagen principal; una promoción puede usar otra imagen de campaña. SQL guarda metadatos y referencias, no grandes binarios ni URLs firmadas que vencen.

En local, ampliar el directorio configurable existente con ubicaciones distintas para catálogo y evidencias privadas. Subida solo por Supervisor/Administrador para producto; validación de formato real, límites, dimensiones, nombre generado y prevención de recorridos de directorio. Publicar fotos mediante un endpoint controlado. Mesero reutiliza la misma imagen; Cocina y Caja no necesitan fotos del plato.

En nube recomendaría **Azure Blob Storage** al acompañar Azure SQL/App Service. Mantener claves estables en SQL y generar URLs de lectura según entorno. Las fotos/QR comerciales y las evidencias de pago deben tener políticas separadas. Las evidencias nunca se publican junto al catálogo: se consultan con autorización y acceso temporal cuando sea necesario. Azure permite separar contenedores y autorizar lecturas privadas. [Acceso a blobs](https://learn.microsoft.com/en-us/azure/storage/blobs/anonymous-read-access-configure).

Para la operación LAN, disponer de copia local o imagen de reserva: una caída de Internet no debe impedir tomar pedidos aunque no carguen fotos. No se instala ni contrata almacenamiento en esta tarea.

## E. Promociones y combos

Reutilizar Producto + producto_componente para lo vendible y sus cantidades. Reutilizar Carta/CartaDetalle para disponibilidad y precio de la carta vigente. No crear otra tabla de combos.

Un combo de precio fijo puede existir hoy como Producto de categoría COMBO y sus componentes, incluido en una carta. Una campaña temporal no está modelada: precio_dia no expresa un inicio y fin de promoción.

Añadir promociones como campaña ligada a producto_id, unidad/ámbito, título, descripción, precio promocional, inicio/fin, activo e imagen opcional. Evitar campañas vigentes superpuestas para el mismo producto/unidad o fijar una prioridad explícita. El backend decide precio aplicable y guarda el precio final histórico en la línea del pedido. Si un combo promocional tiene composición propia, crear/reutilizar el Producto compuesto correspondiente y promoverlo, sin una segunda lista paralela de componentes.

## F. Pedido web y reutilización operativa

Recomiendo pedido_web como cabecera comercial anterior a cocina y pedido_web_detalle como copia del carrito aceptado. No duplicar pedidos de cocina: al confirmar pago se vincula una única Atencion con sus Pedido/PedidoDetalle existentes.

Cabecera: cliente, unidad, canal WEB, tipo RECOJO_LOCAL/DELIVERY, contacto copiado, subtotal, tarifa de entrega aplicada, total, estado de pago, estado de cumplimiento, fechas y clave de operación idempotente. Detalle: producto, cantidad, nombre/precio/observación al confirmar, promoción aplicada y composición necesaria para conservar lo comprado. Totales calculados en servidor, nunca aceptados del navegador.

Guardar una relación única pedido_web↔atencion cuando se acepte; antes puede ser nula. La web puede consultar el menú fuera de horario, pero no aceptar un pedido con promesa de preparación inmediata si esa unidad no está operando. Inicio sencillo: pedidos inmediatos de una unidad abierta, sin programación futura.

No llamar directamente a PedidoService como si el cliente fuera mesero. Crear un servicio de aplicación de pedidos web que comparta reglas de productos/cartas y materialice las líneas operativas. Registrar al cajero que acepta como actor, sin falsificar mesero_id. Será necesario admitir origen WEB sin mesero, conservando la obligación para atención presencial y revisando DTOs/EntityGraphs que lo suponen obligatorio.

Revalidar disponibilidad al cotizar y al aceptar. Falta decidir cuánto tiempo dura una reserva y cómo impedir que se venda stock/carta agotada mientras Caja revisa el pago; no prometer una reserva que hoy no existe.

## G. Dirección, contacto y tarifa

Correcto: la dirección corresponde al pedido, no tiene que ser un atributo fijo del perfil. Copiar nombre/celular y dirección/referencia para conservar lo usado aunque el cliente edite después su perfil. Direcciones guardadas sería una mejora posterior opcional.

Configuración de delivery por unidad: habilitado y tarifa vigente, administrable con actor/fecha. Copiar la tarifa en el pedido; el cambio futuro no modifica históricos. RECOJO_LOCAL exige tarifa cero. DELIVERY requiere dirección/celular y tarifa válida.

La tarifa no es un plato ni un insumo. Debe formar parte del total cobrado y del comprobante como concepto de servicio identificable; no sumarla a los productos más vendidos ni a ocupación de mesas.

## H. Pagos manuales y configuración

Reutilizar el catálogo metodos_pago; agregar configuracion_pago_web para receptor, titular, teléfono/banco/cuenta/CCI, QR, unidad, activo y vigencia. Solo los métodos autorizados para web: Yape, Plin y Transferencia. Una desactivación no borra la configuración que respaldó un pago anterior.

Separar intento_pago_web de pagos. El primero guarda lo que declara el cliente: método, operación, monto reportado, archivo privado, fecha y estado de revisión. No aumenta ventas ni recaudación. pagos conserva dinero confirmado por el cajero.

El backend calcula el monto exigible; Caja comprueba el ingreso real en el canal bancario. Una captura no verifica automáticamente una transferencia. Detectar referencias repetidas mediante método/receptor/operación/fecha, con reglas basadas en el formato real del proveedor; no asumir que cualquier número escrito es único en todo el sistema.

Guardar evidencias privadas en archivos, con trazabilidad de quién las envió y quién las revisó. Conservar cada intento y observación; no sobrescribir silenciosamente la evidencia anterior.

## I. Pedidos web en Caja

Caja es el lugar adecuado para confirmar dinero. Agregar una pestaña de pendientes por unidad, con detalle, total, evidencias y operaciones. Confirmar, Observar y Rechazar necesitan fecha, usuario y motivo. Observar permite corregir o completar un pago; Rechazar impide enviar a cocina.

Confirmación con sesión de caja real abierta y atribución al cajero, incluso siendo un medio digital. Su importe aparece en los medios de esa sesión y en recaudación, pero no aumenta efectivo físico. Si no hay cajero/sesión/turno disponible, no simular confirmación.

Transacción única e idempotente: bloquear pedido/intento, validar importes y duplicados, registrar cobro/pagos/boleta, materializar pedido operativo y publicar aviso después del commit. Evitar dos cajeros confirmando dos veces. Un reintento devuelve la misma confirmación. Supervisor puede consultar/apoyar; registrar dinero requiere el permiso de Caja o Administrador, no asignarlo por defecto a todo Supervisor.

No hacen falta WhatsApp automático ni un panel nuevo: el celular sirve para comunicación externa.

## J. Cocina y el conflicto del prepago

Reutilizar la tarjeta, responsable, zonas, agrupación, notas, checks, estados e historial de Cocina. Agregar etiquetas WEB · DELIVERY / WEB · RECOJO. Nunca mostrar a cocina pedidos con pago por validar, observado o rechazado.

El ajuste principal es separar **pago saldado** de **atención operativa terminada**. Hoy CajaService.cobrar exige pedido listo y cerrarPorPago libera/cierra la atención; CocinaService.lista excluye fecha_fin no nula. Por ello no se debe llamar sin cambios a cobrar para un pedido web que aún no se prepara.

Propuesta: conservar el flujo presencial tal cual y extender el registro de cobro para prepago WEB. Registrar fecha_saldada y mantener la atención operativa abierta hasta entregar; el pedido web conserva el estado de cumplimiento. Las consultas de cocina deben incluir ese origen pagado y pendiente de preparación. Extraer el registro financiero compartido, sin duplicar generación de boletas ni idempotencia y sin retirar las validaciones actuales para mesas.

Los reportes actuales usan atenciones cerradas por pago. Al implementar prepago deberá adoptarse fecha_saldada para la cohorte financiera y rellenarse solo para históricos comprobados como pagados; de otro modo se contaría la venta el día de entrega o se perderían prepagos aún en cocina. Esta adaptación es futura, no se hizo en la conexión actual del Administrador.

Si un pago confirmado termina en cancelación, harán falta reglas reales de devolución/corrección. Rechazar una evidencia antes de confirmar no es anular un cobro. El sistema actual aún no resuelve devoluciones: no añadir un botón que finja devolver dinero.

## K. Motorizado

Mantener Cargo Motorizado y Empleado. Asignar un empleado activo, no archivado y con ese cargo; no exigir usuario ni crear rol/panel. Guardar empleado_id, quién asignó, fecha y cambios de asignación. El empleado asignado permanece en el histórico aunque luego deje de trabajar.

Después de preparado, Caja con permiso o Supervisor pueden marcar DESPACHADO y ENTREGADO, con actor y fechas. RECOJO_LOCAL no requiere motorizado y pasa a entregado cuando se retira. No GPS, ubicación en vivo ni promesas automáticas de llegada.

## L. Mis pedidos y estados legibles

El cliente solo puede consultar pedidos propios: el backend obtiene cliente_id del principal, no confía en un parámetro editable. No exponer datos de otros clientes, caja, cocineros o personal de reparto.

| Situación real | Texto al cliente |
| --- | --- |
| Intento pendiente | Pago por validar |
| Observación | Revisa tu pago, con el motivo visible |
| Rechazado | Pago rechazado, con motivo permitido |
| Confirmado y todavía sin preparación | Pago confirmado |
| ENVIADO_COCINA | Pedido recibido |
| EN_PREPARACION | En preparación |
| PREPARADO, recojo | Listo para recoger |
| PREPARADO, delivery | Preparado |
| Delivery despachado | En reparto |
| Entrega/retiro confirmado | Entregado |
| Cancelación operativa autorizada | Cancelado; su situación financiera se informa aparte |

Preparado y Listo para recoger pueden ser el mismo hito de cocina para recojo; no inventar dos botones sin necesidad. No exponer PENDIENTE_PAGO de una mesa como estado del envío. Actualizar mediante eventos privados por cliente o invalidaciones sin datos personales; no reutilizar un socket global que revele pedidos ajenos.

## M. Despliegue y compatibilidad con LAN

Para una **demostración académica**, recomendaría Angular en Azure Static Web Apps, Spring Boot Java 21 en Azure App Service Java SE, Azure SQL Database y Blob Storage. Permite conservar T-SQL/JDBC/Flyway sin reescribir a PostgreSQL. Deben probarse las migraciones en Azure SQL y revisar permisos: pertenecer a la misma familia no garantiza compatibilidad sin pruebas. [Java en App Service](https://learn.microsoft.com/en-us/azure/app-service/configure-language-java), [fallback de Angular](https://learn.microsoft.com/en-us/azure/static-web-apps/configuration).

Azure for Students puede aportar crédito sujeto a elegibilidad. La oferta gratuita de Azure SQL tiene límites mensuales; si se configura pausa al agotarlos la base queda inaccesible hasta el mes siguiente. No se debe presentar como hosting ilimitado para el restaurante. [Programa académico](https://learn.microsoft.com/en-us/azure/education-hub/faq), [límites SQL](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer-faq).

Render es viable para una demo del frontend y un contenedor Java, manteniendo SQL fuera de Render. Su plan web gratuito se suspende tras inactividad y el disco es efímero: no guardar allí imágenes subidas ni evidencias. No migraría la base a Postgres solo por el hosting. [Limitaciones oficiales](https://render.com/docs/free).

**Producción real requiere otra decisión explícita:** colocar todo el backend y SQL en nube haría depender las mesas/caja de Internet, contrario a la prioridad LAN actual. No recomendaría hacerlo silenciosamente. Para conservar una única base local, estudiar publicar solo la API de clientes a través de una pasarela HTTPS segura hacia el servidor LAN, sin exponer SQL Server, conservando el acceso interno directo. Si se cae Internet, el local sigue operando y la web no admite pedidos nuevos hasta restablecer conexión. Eso requiere PC encendida, conectividad y operación de la pasarela.

Si se quiere que la web siga aceptando pedidos mientras el local está desconectado, hace falta una cola pública duradera con aceptación diferida y sincronización idempotente; es otra ampliación que excede el alcance simple y la prohibición actual de sincronización compleja. No mantener dos bases operativas independientes vendiendo el mismo stock como si fueran una sola.

Separar entornos local/demo/producción, secretos por variables, HTTPS/WSS, orígenes exactos de Google/CORS, copias de seguridad y límites de gasto. No contratar ni desplegar ahora.

## N. Esquema, migraciones y documentación futura

Tablas propuestas y motivo:

| Tabla | Necesidad |
| --- | --- |
| clientes | Perfil y estado del comprador, separado de empleados |
| cliente_identidades | Una o más credenciales Google/Local por cliente |
| cliente_tokens_accion | Hash/vencimiento/uso de verificaciones y recuperación local |
| archivos | Referencias, metadatos y autorización de fotos/QR/evidencias |
| promociones | Campañas temporales sin duplicar productos/componentes |
| configuracion_delivery | Tarifa administrable por unidad |
| configuracion_pago_web | Datos de recepción y QR por método/unidad |
| pedidos_web | Compra, contacto, entrega, importes y vínculos operativos |
| pedido_web_detalle | Copia histórica de productos/precios antes de cocina |
| intentos_pago_web | Declaraciones y evidencias antes de confirmar dinero |
| pedido_web_eventos | Historial de revisión, asignación, despacho y entrega |

Una sola tabla de eventos puede incluir revisiones financieras y cambios de reparto con tipos explícitos; no crear tres historiales que guarden lo mismo. Asignación actual y marcas de entrega pueden ir en pedidos_web en esta primera versión. No hacen falta tabla de motorizados, usuarios laborales para clientes, direcciones favoritas ni otra tabla de combos.

Cambios probables en tablas existentes: imagen principal de Producto; canal y fecha_saldada en Atencion; mesero opcional solo para WEB; relación cobro/intento web única; conceptos/importes de entrega en el cobro/comprobante y sus aplicaciones. Revisar restricciones de total y cálculo tributario de la boleta simulada antes de sumar delivery. No volver a usar S/10 fijo.

Migraciones por etapas: identidad/seguridad; archivos y catálogo; campañas; cabecera web y configuración; confirmación financiera y ciclo operativo; reparto/auditoría. Los números se determinan **después de actualizar develop en el momento de implementar**. V18 es la última revisada hoy, no una garantía de que la próxima siga siendo V19. No se creó ningún archivo Flyway de esta segunda parte.

Documentos a actualizar cuando se apruebe e implemente:

- AGENTS.md: nuevos actores/clientes, origen WEB, prepago, entrega y relación con LAN. No convertir propuestas en reglas actuales.
- README y arquitectura: layouts, dominios, entornos, almacenamiento y despliegue.
- docs/requisitos/requisitos-sistema.md: hoy excluye delivery por Internet; agregar alcance aprobado y requisitos de Google, registro local, catálogo, checkout, revisión, seguimiento y administración.
- docs/negocio/reglas-negocio.md: precio, vigencias, tarifa histórica, una unidad por pedido, horario, stock/reservas, confirmación, devoluciones, permisos y trazabilidad.
- Casos de uso: compra web, vinculación de identidad, observación/reintento, confirmación concurrente, recojo y despacho.
- Manuales Supervisor/Mesero/Cocina/Caja/Administrador y nuevo manual Cliente.
- Documentación de base de datos, diagrama, diccionario, migraciones y contratos REST/WebSocket.
- Matriz de permisos y pruebas: aislamiento cliente/empleado, acceso a pedidos propios y evidencias, totales del servidor, pagos duplicados, turnos cerrados y caída de Internet.

Requisitos nuevos sugeridos: RF-WEB-01 catálogo público; 02 campañas; 03 cliente local/Google; 04 vinculación segura; 05 carrito de una unidad; 06 checkout y tarifa histórica; 07 evidencia privada; 08 revisión financiera; 09 único envío a cocina tras confirmar; 10 entrega/retiro; 11 asignación de motorizado; 12 historial propio; 13 administración de clientes y configuración. RNF: independencia de LAN, HTTPS, privacidad de evidencias, idempotencia, respaldo y límites de archivos.

## Orden recomendado y criterio de aceptación

1. Acordar alcance LAN/nube, una unidad por carrito y devoluciones antes de habilitar dinero real.
2. Catálogo público e imágenes reutilizadas; sin checkout todavía.
3. Clientes/Google/local, pruebas de permisos y recuperación.
4. Promociones, configuración de tarifa y métodos.
5. Pedido web y revisión de evidencias en Caja.
6. Prepago y Cocina con ciclo operativo separado y reportes ajustados.
7. Recojo/delivery, asignación y Mis pedidos.
8. Pruebas completas y despliegue académico; evaluar producción aparte.

Una implementación futura solo se considera lista si confirmar dos veces no duplica pago/boleta/cocina, el cliente no puede ver pedidos ajenos, los totales no dependen del navegador, una atención web pagada permanece visible en Cocina hasta terminar, y la operación presencial conserva su comportamiento.

