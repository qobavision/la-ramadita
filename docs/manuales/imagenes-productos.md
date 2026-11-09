# Imágenes de productos, recetas y combos

Implementado en M04/M05. Una imagen opcional por **Producto**, compartida por sus cartas, sin cambiar recetas, insumos, componentes, precios ni existencias.

## Uso en Supervisor

- Inventario → Recetas → Agregar/Editar: «Foto del producto» debajo de los datos y antes de los insumos.
- Inventario → Combos → Agregar/Editar: mismo editor antes de las recetas componentes.
- Carta → Editar el bloque correspondiente: «Fotos de los productos» muestra una sección desplegable por producto seleccionado. Sirve también para bebidas sin receta. «Guardar foto» aplica ese cambio independientemente del precio o de la composición de la carta; cancelar la edición de carta no revierte una foto ya guardada.

El editor permite seleccionar, previsualizar, reemplazar y quitar. La foto es opcional. Después de una selección inválida se puede elegir otra o continuar sin foto.

En Recetas/Combos, la selección se aplica al guardar el formulario. Primero se guarda el producto para disponer de ID; después su foto. Si el segundo paso falla, se informa que los datos ya están guardados, el diálogo conserva el ID y el archivo seleccionado para reintentar sin crear otro producto. No hay una transacción única entre esas dos peticiones HTTP. Cancelar descarta la selección aún no aplicada.

## Reglas visibles y validación

| Regla | Valor |
| --- | --- |
| Formatos de entrada | WebP, JPG/JPEG y PNG |
| Tamaño máximo | 1 MiB = 1 048 576 bytes, mostrado como 1 MB |
| Recomendación | 800 × 800 px, cuadrada, relación 1:1 |
| Máximo aceptado | 1600 px de ancho y 1600 px de alto |
| Salida almacenada | JPEG, calidad 85 %, máximo 800 px por lado, máximo 1 MiB |

La proporción cuadrada es una **recomendación**, no una obligación. Las fotos rectangulares se admiten y se reducen conservando su proporción, sin ampliarlas ni recortarlas. La tarjeta del Mesero usa object-fit: cover, por lo que puede recortar visualmente la foto dentro de su espacio.

El navegador valida formato declarado, peso y dimensiones para orientar al usuario. El servidor vuelve a validar: nombre sin rutas/control, extensión permitida, MIME, formato detectado por ImageIO, contenido decodificable y dimensiones antes de descomprimir la imagen completa. Una extensión PNG no convierte SVG, texto o un ejecutable en una imagen válida.

Se normaliza a un nuevo JPEG RGB: se descarta metadata/contenido añadido y no se conserva animación. La transparencia queda sobre blanco. Esto evita distribuir originales pesados y permite una salida uniforme. TwelveMonkeys ImageIO 3.15.3 añade la lectura WebP al JDK; no se necesita un ejecutable nativo ni Internet al operar. [Proyecto y versiones oficiales](https://github.com/haraldk/TwelveMonkeys/releases).

Spring limita el archivo multipart a 1 MiB y la petición completa a 2 MB para admitir sus cabeceras. El límite del servicio se verifica también si una carga no pasa por el parser HTTP habitual. Errores de validación: 422; exceso del parser: 413; archivo ausente: 400.

## Producto y SQL Server

V19__producto_imagen.sql agrega dbo.productos.imagen_clave NVARCHAR(100), nullable, con índice único filtrado. Contiene únicamente una clave opaca como UUID.jpg. No se guardan imágenes binarias, base64, nombres originales, rutas de Windows ni credenciales.

ProductoResponse, RecetaResponse y CartaDetalleResponse incluyen imagenUrl, que puede ser null. Una receta y un combo usan la imagen de su Producto; no se agrega nada a receta_detalle ni producto_componente.

Al reemplazar se bloquea la fila de Producto, se guarda otro archivo con clave nueva y se cambia la referencia. Después de confirmar SQL se retira el archivo anterior. Si SQL revierte, se retira el nuevo y se conserva el anterior. Una eliminación física fallida se registra para limpieza operativa; no se oculta como fallo de una transacción ya confirmada. Un apagado abrupto entre disco y SQL puede dejar un archivo sin referencia: revisar por claves antes de una eventual limpieza, nunca borrar toda la carpeta.

## Almacenamiento local y respaldo

Configuración:

- CARTA_ARCHIVOS_DIR: directorio base. Por defecto datos/carta **relativo al directorio desde el que arranca el backend**.
- PRODUCTOS_ALMACENAMIENTO: local por defecto y único proveedor implementado hoy.
- Ejecutando desde backend/, las fotos quedan en backend/datos/carta/productos/UUID.jpg.
- En una instalación conviene configurar una ruta absoluta, persistente y con permisos de escritura para la cuenta del backend.

AlmacenImagenesLocal no usa el nombre original. Valida las claves generadas, no permite recorridos de ruta, no sigue enlaces de archivo al leer y no lista el directorio por HTTP. Cada escritura usa un nombre nuevo, sin sobrescribir otro archivo.

.gitignore excluye las ubicaciones locales habituales y la carpeta raíz imagenes/ de referencias aportadas por usuarios. Además, el adaptador crea un .gitignore dentro de productos si no existe, protegiendo también ubicaciones personalizadas dentro de un checkout. No guardar estos archivos en frontend/public ni convertirlos en assets versionados.

Respaldar **SQL y la carpeta de imágenes**. Restaurar solo SQL no restaura las fotos: si falta una, Mesero mostrará placeholder. No eliminar la carpeta al actualizar el backend.

## API, permisos y caché

| Método | Ruta | Permiso |
| --- | --- | --- |
| PUT multipart, parte archivo | /api/v1/productos/{id}/imagen | ADMINISTRADOR o SUPERVISOR |
| DELETE | /api/v1/productos/{id}/imagen | ADMINISTRADOR o SUPERVISOR |
| GET JPEG | /api/v1/productos/imagenes/{clave} | Foto de catálogo de lectura pública por clave registrada |

PUT/DELETE devuelven imagenUrl. La URL en los DTO es relativa al prefijo de la API: /productos/imagenes/UUID.jpg; Angular añade environment.apiUrl. No se fija localhost en los componentes.

La lectura pública está limitada a una foto de catálogo cuya clave figure actualmente en Producto: no publica archivos arbitrarios ni datos de empleados. Esto permite usar img sin poner tokens JWT en URLs y deja disponible el mismo contrato para la futura web. Las fotos del catálogo no son un almacenamiento para evidencias privadas.

Se responde image/jpeg, X-Content-Type-Options: nosniff y caché pública de un día immutable. Cada reemplazo cambia la clave/URL, evitando que el navegador muestre una versión anterior por caché.

## Mesero y tiempo real

CartasService mapea imagenUrl a imagen; la conversión a PlatoCarta la conserva. FotoProducto muestra la imagen con carga diferida/decodificación asíncrona y un placeholder limpio si no existe o falla su descarga. La ausencia de imagen nunca impide pedir.

El backend publica CATALOGO_ACTUALIZADO después del commit de la foto. PedidosTiempoReal lo separa de los eventos de cocina y Mesero consulta la carta vigente. Al reconectar también invalida el catálogo. Esta actualización no bloquea la cola de escrituras de pedidos ni añade consultas de catálogo en cada aviso de cocina.

Cocina y Caja conservan sus pantallas sin fotos.

## Cambio futuro a Supabase Storage

AlmacenImagenesProducto define guardar, leer y eliminar. El adaptador local se selecciona por configuración. Para usar Supabase después:

1. Implementar AlmacenImagenesSupabase con el mismo contrato y selección por PRODUCTOS_ALMACENAMIENTO.
2. Configurar bucket/prefijo y credenciales **solo en el backend**, mediante variables de entorno.
3. Copiar los JPEG actuales al bucket conservando sus UUID.jpg. Verificar el inventario de claves antes de cambiar de proveedor.
4. Mantener el endpoint de lectura del backend como fachada; este puede leer de un bucket privado. No guardar URLs firmadas que vencen en Producto.
5. Mantener las mismas validaciones y limpieza tras commit/rollback; probar errores y reintentos contra el proveedor.
6. Para operación LAN, conservar almacenamiento/caché local si se necesita que las fotos sigan disponibles sin Internet; el placeholder mantiene la operación si no están accesibles.

Así no cambian Producto, la referencia SQL, los DTO, el editor ni Mesero. No se implementó ni configuró Supabase, no se solicitaron claves ni se creó una base PostgreSQL. Usar Storage no obliga a migrar la base del negocio fuera de SQL Server. [Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals), [control de acceso](https://supabase.com/docs/guides/storage/security/access-control).

## Verificación

Pruebas de contenido y límites (incluido WebP real), almacenamiento y rutas, commit/rollback de archivos, persistencia/DTO/API/permisos contra SQL Server, preview/reintento/eliminación/placeholder y actualización de catálogo en Angular. Las pruebas SQL de imágenes revierten sus datos y comprueban que no queden fotos de esas transacciones.

Flyway debe validar las 19 migraciones con dbo en V19; JPA conserva ddl-auto=validate. No modificar V1–V18.

Verificado en el entorno local: suite completa backend aprobada y 20 pruebas específicas de imágenes correctas en la revisión final; 185 pruebas frontend correctas. Build Angular correcto, con las advertencias preexistentes de tamaño de panel-layout.scss y admin-layout.scss. Flyway validó 19 migraciones y JPA inició con ddl-auto=validate. Sin commit ni push.

