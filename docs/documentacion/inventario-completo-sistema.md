# Inventario completo del estado real de La Ramadita

Fecha de corte: 9 de noviembre de 2026, America/Lima. Repositorio revisado: la-ramadita; rama feature/panel-mesero; referencia inicial 82e5dc1. Este documento describe el código disponible y los metadatos del SQL Server local consultado durante la revisión. No es una especificación futura ni una declaración de que todas las posibilidades del esquema tienen una pantalla implementada.

Se revisaron rutas Angular, plantillas, formularios, servicios HTTP, modelos, controladores, servicios de negocio, seguridad, migraciones V1–V20 y resultados de pruebas. Se consultó únicamente estructura e historial Flyway de SQL Server, sin incluir datos personales, secretos ni credenciales. La documentación anterior se usó como apoyo y se contrastó con esas fuentes. Los resultados de pruebas anteriores y las comprobaciones de esta revisión se distinguen en la sección 32.

Convenciones: «interfaz» significa un control disponible en un componente asociado a una ruta; «API» significa una operación HTTP implementada; «modelo» indica una posibilidad de entidades/esquema que no necesariamente tiene flujo completo. «Pendiente» no equivale a funcionalidad disponible. Las acciones descritas conservan las restricciones de rol, propiedad, turno y estado que se explican en cada módulo.

El inventario abarca los **12 módulos funcionales M01–M12**, distribuidos entre cinco paneles y sus funciones compartidas. Contiene 37 fichas de tablas, 33 fichas de entidades, 98 operaciones REST y 455 capacidades/controles granulares. M11 se materializa en consultas de ventas, pagos y comprobantes de los paneles existentes, sin un panel independiente.

Índice de lectura:

- [Sistema y tecnologías](#1-identificación-propósito-y-alcance), [actores y permisos](#3-actores-cargos-y-permisos), [autenticación y MFA](#5-autenticación-mfa-y-recuperación), [rutas](#6-rutas-navegación-y-comportamiento-común).
- [Dashboard](#7-administrador-dashboard), [Reportes BI](#8-administrador-reportes--bi), [Control de caja](#9-administrador-control-de-caja), [Empleados y Usuarios](#10-administrador-empleados-usuarios-y-accesos).
- [Inicio Supervisor](#11-supervisor-inicio-y-monitoreo), [Turnos y personal](#12-supervisor-turnos-y-personal), [Zonas](#13-supervisor-zonas-y-mesas), [Compras y proveedores](#14-supervisor-compras-recepción-y-proveedores), [Inventario](#15-supervisor-inventario-recetas-y-combos), [Productos, cartas y fotos](#16-productos-cartas-e-imágenes).
- [Turnos automáticos](#17-turnos-funcionamiento-automático-y-persistencia), [Mesero](#18-mesero-salón-listado-y-alertas), [editor de pedido](#19-mesero-editor-y-datos-guardados-en-cada-paso), [Cocina](#20-cocina-monitor-y-preparación), [Caja](#21-caja-pantallas-pagos-y-documentos).
- [SQL completo](#22-inventario-completo-de-sql-server), [entidades](#23-entidades-y-modelos-de-dominio-backend), [API REST](#24-catálogo-completo-de-endpoints-rest), [estados](#25-estados-enums-y-transiciones-funcionales), [reglas](#26-reglas-de-negocio-implementadas-inventario-transversal), [búsquedas](#27-inventario-de-búsquedas-filtros-y-selecciones), [validaciones](#28-validaciones-por-capa).
- [Automatizaciones](#29-automatizaciones-implementadas), [datos calculados](#30-datos-calculados-frente-a-datos-almacenados), [métricas](#31-reportes-y-métricas-significado-de-fechas-y-registros), [pruebas](#32-estado-de-pruebas-y-verificaciones), [responsive](#33-responsive-y-dispositivos), [descartado](#34-propuestas-históricas-y-partes-sin-flujo-actual).
- [Flujos entre módulos](#35-dependencias-y-flujos-completos-entre-módulos), [455 funcionalidades](#36-inventario-granular-de-funcionalidades-existentes), [WebSocket](#37-websocket-y-actualización-en-tiempo-real), [trazabilidad](#38-trazabilidad-principal-y-mapa-de-lectura), [límites de certeza](#39-límites-de-certeza-del-inventario-y-cierre-del-alcance-documental).

## 1. Identificación, propósito y alcance

El Sistema Integral de Gestión para Restaurante y Pollería La Ramadita administra la operación interna de dos negocios, Restaurante y Pollería, con usuarios compartidos y una sola base de datos. Coordina la preparación de la oferta, las atenciones de salón y para llevar, los envíos a cocina y el cobro, y permite consultar la información generada por esas operaciones.

En la operación real cubierta por el código, Supervisor prepara insumos, recetas, combos, menús, zonas y horarios; Mesero abre una atención y registra consumo; Cocina toma la preparación y confirma que terminó; Caja registra pagos y libera la mesa al saldar; Supervisor monitorea la operación y Administrador consulta información general, empleados y cuentas de acceso. El sistema conserva responsables, fechas y estados de esos pasos.

Procesos disponibles:

- Gestión de empleados, cuentas internas, un rol permanente por cuenta, estados operativos y archivado.
- Autenticación con contraseña y segundo factor TOTP obligatorio, recuperación y restablecimiento administrativo.
- Horarios por negocio, apertura automática/manual de turno, asistencia y funciones temporales.
- Zonas, generación de mesas y seguimiento de atención.
- Proveedores, compras de insumos y recepciones parciales o completas con entradas de inventario.
- Insumos, unidades, umbrales de stock, composición de recetas y combos.
- Cartas por negocio, secciones, precios de venta y disponibilidad.
- Fotos opcionales de productos, con carga desde Recetas y Combos en la interfaz actual.
- Borradores persistidos, varios envíos por atención, notas, comensales y anulación condicionada.
- Monitor de cocina por atención, responsable de preparación, checks y confirmación final.
- Sesión individual de caja, pagos completos o por cantidades de productos, medios combinados, entradas/salidas de efectivo, precuenta y boleta simulada.
- Consultas administrativas de ventas, productos, horarios, ocupación y cierres de caja.
- Notificaciones de invalidación por WebSocket y actualización posterior mediante HTTP autorizado.

No están disponibles como procesos completos: web pública de venta, cuentas de clientes, Google Sign-In, pedidos web, delivery web, panel de motorizado, promociones web, integración SUNAT, consulta real RENIEC, cobro bancario automático, facturas electrónicas, devolución de dinero o anulación/corrección de pagos y boletas. Tampoco se encontró ejecución de descuento automático de insumos por preparación, pantalla para registrar mermas/ajustes, cálculo de utilidad real ni un módulo de planillas. La existencia de columnas, cargos o valores de estado relacionados no cambia ese alcance.

La operación es local/LAN: el backend y SQL Server deben estar disponibles dentro de la red. No hay Service Worker, cola de pedidos offline ni sincronización entre bases desconectadas. TOTP se verifica localmente; no exige conexión con Google, Microsoft o 2FAS.

## 2. Tecnologías, estructura y conexiones

### 2.1 Frontend

package.json declara Angular 22.2.x, TypeScript 6.0.2, RxJS 7.8.x, Bootstrap 5.3.8 y tslib. El código usa componentes standalone, signals/computed/effect, formularios reactivos para acceso/personal y FormsModule con ngModel en buena parte de la operación. El cambio de detección OnPush aparece en los componentes operativos y administrativos. Los estilos son SCSS; Bootstrap se incluye globalmente mediante angular.json. No aparece una dependencia de Chart.js, ApexCharts, ECharts, Material, PrimeNG ni STOMP: los gráficos administrativos se implementan dentro del proyecto y el socket usa WebSocket nativo del navegador.

La aplicación arranca en frontend/src/main.ts; app.config.ts registra router y HttpClient con interceptor. app.routes.ts carga perezosamente los paneles. El armazón común es core/layout/panel-layout; cada panel entrega su menú mediante su archivo .panel.ts. El contenido se organiza en paneles/admin, supervision, mesero, cocina y caja. Los adaptadores HTTP comunes están en auth, personal, turnos, zonas, inventario, carta y pedidos.

Servicios HTTP presentes: AuthService, EmpleadosService, UsuariosAdminService, TurnosService, ZonasService, ProveedoresService, ComprasService, InsumosService, MovimientosService, ProductosService, RecetasService, CartasService, ImagenesProductoService, AtencionesService, OperacionService y servicios propios de Cocina/Caja. crearConsultaAdmin concentra las consultas y estados de las tres pantallas analíticas. PedidosTiempoReal obtiene el pase y administra la conexión WebSocket.

Utilidades compartidas: comparación sin tildes/mayúsculas en shared/texto/busqueda.ts; normalización descriptiva; formato y longitud de documentos peruanos; extracción de mensajes de error HTTP; formato monetario y fechas en los modelos de cada dominio; agrupación de cocina, resumen por comensal, rango de fechas y ocupación por hora. Componentes compartidos: Icono con SVG del propio proyecto, EncabezadoPagina, Segmento, TablaListado, Paginacion, Dialogo, EstadoVacio, TarjetaModulo, FiltrosConsulta, BloqueGrafico y FotoProducto. EditorImagenProducto es reutilizado dentro de Inventario. No son pantallas adicionales.

### 2.2 Backend

Maven usa Spring Boot 4.1.1 y Java 21. Dependencias declaradas: starters Web MVC, Data JPA, Security, OAuth2 Resource Server para primitivas JWT/Nimbus, Validation, WebSocket y Flyway; flyway-sqlserver; controlador mssql-jdbc. Para QR se usa ZXing core 3.5.4; para leer WebP, TwelveMonkeys imageio-webp 3.15.3. La criptografía TOTP y AES-GCM emplea APIs del JDK. Los tests usan los starters de pruebas correspondientes, JUnit y Mockito incluidos por esas dependencias.

Es un único backend bajo com.laramadita.backend, dividido en seguridad, usuarios, empleados, unidadesnegocio, turnos, zonas, proveedores, compras, insumos, inventario, productos, pedidos, cocina, caja, supervision, reportes y shared. Las capas habituales son api/dto, service, model y repository. Analítica y MFA utilizan también JDBC parametrizado. No hay un microservicio por panel ni una base separada para cada negocio.

Los controladores reciben DTO, validan mediante Jakarta Validation y delegan en servicios transaccionales. Se usan bloqueos para serializar operaciones delicadas como MFA, atención/cobro, recepción y reemplazo de imagen. Las entidades no se envían directamente como representación general del dominio: se construyen respuestas específicas.

### 2.3 SQL Server y Flyway

El servidor consultado informa ProductVersion 17.0.1000.7, Express Edition (64-bit), correspondiente a la instalación local SQL Server 2025. Las 37 tablas observadas están en dbo. Hay 35 tablas de aplicación, flyway_schema_history y sysdiagrams. Esta última es soporte de diagramas de SQL Server, no una entidad funcional ni una migración de negocio. Se encontraron 282 columnas, 66 relaciones FK, 59 restricciones CHECK y dos secuencias. El detalle completo está en la sección 22.

application.properties exige DB_URL, DB_USERNAME y DB_PASSWORD; activa Flyway en classpath:db/migration; utiliza spring.jpa.hibernate.ddl-auto=validate y open-in-view=false. Hibernate valida contra el esquema; no lo crea ni lo actualiza. Flyway registra las 20 migraciones V1–V20; el inventario posterior identifica cada una.

### 2.4 Comunicación y configuración de ejecución

El navegador usa environment.apiUrl=/api/v1 tanto en desarrollo como en producción. En desarrollo proxy.conf.js reenvía /api y /ws al backend; API_PROXY_TARGET permite cambiar el destino sin editar servicios. Producción asume un host que publique frontend y rutas de API/socket mediante la configuración de despliegue. El backend normalmente escucha en 8080 y Angular en 4200. No hay acceso SQL desde Angular.

Variables utilizadas: DB_URL, DB_USERNAME, DB_PASSWORD; JWT_SECRET, JWT_EXPIRATION_MINUTES (480 por defecto); MFA_ENCRYPTION_KEY; APP_ADMIN_USERNAME y APP_ADMIN_PASSWORD para inicialización condicionada; CORS_ALLOWED_ORIGINS; CARTA_ARCHIVOS_DIR; PRODUCTOS_ALMACENAMIENTO; BOLETA_IMPUESTO_PUNTOS_BASICOS (1800 por defecto); API_PROXY_TARGET en el proceso de Angular. No se reproducen valores reales. El archivo .env.example es orientativo: Spring no carga automáticamente un .env arbitrario. scripts/setup-dev.ps1 prepara el entorno local y conserva la clave MFA existente.

Ejecución prevista desde backend: mvnw.cmd spring-boot:run; desde frontend: npm install o npm ci con dependencias resueltas y npm start. El frontend requiere una versión de Node admitida por Angular 22; la revisión utiliza el Node instalado, sin cambiar dependencias. La cuenta que ejecuta backend necesita acceso SQL y escritura en el directorio de fotos. Una terminal/IDE ya abierta puede no heredar una variable creada después: es especialmente relevante para MFA_ENCRYPTION_KEY. Para LAN se usa la dirección del servidor y el proxy/configuración correspondiente, no localhost escrito en componentes.

## 3. Actores, cargos y permisos

### 3.1 Personas y conceptos reales

| Actor/concepto | Representación real | Usuario y panel |
| --- | --- | --- |
| Administrador/dueño | Rol ADMINISTRADOR; DUEÑO es denominación histórica renombrada en V2 | Cuenta interna; /admin y acceso a los cuatro paneles operativos con la misma identidad |
| Supervisor | Rol SUPERVISOR; también existe el cargo laboral Supervisor | Cuenta interna; /supervision |
| Mesero | Rol MESERO o función temporal pertinente | Cuenta interna; /mesero |
| Cocina | Rol COCINA o función temporal Cocina; el cargo puede ser Cocinero u otro | Cuenta interna; /cocina |
| Caja | Rol CAJA o función temporal Caja; distinto del cargo Cajero | Cuenta interna; /caja |
| Empleado sin usuario | Registro laboral con cargo, contacto y estado | No inicia sesión; no tiene panel ni segundo factor |
| Motorizado, Almacenero, Seguridad y ayudantes | Cargos del catálogo de empleados | No conceden permisos ni tienen panel propio; pueden existir sin usuario |
| Proveedor | Entidad de compras | No es usuario ni actor con sesión |
| Nombre de cliente de atención/boleta | Texto opcional del servicio o comprobante | No hay entidad Cliente ni autenticación externa |

Los cargos ordenados en EmpleadoService son Supervisor, Cajero, Ayudante de cajero, Cocinero, Ayudante de cocina, Mesero, Motorizado, Almacenero, Seguridad y Otro. No existe cargo Administrador. El rol define permisos; el cargo describe trabajo. No se deduce automáticamente rol desde cargo.

### 3.2 Matriz operativa

| Actor/rol | Función | Consultar | Crear | Editar | Eliminar/cancelar | Restricciones |
| --- | --- | --- | --- | --- | --- | --- |
| ADMINISTRADOR | Gestión general | Personal, usuarios, analítica y paneles operativos | Empleados, cuentas y operaciones permitidas en otros paneles | Roles, claves, estados, configuración y operación | Archivados, reset 2FA y cancelaciones dentro de sus reglas | No elimina último administrador activo; no se autoarchiva/inactiva; no cambia su propia función de turno ni se expulsa; caja propia |
| SUPERVISOR | Configuración y monitoreo | Turno, personal asistente, mesas, cocina, cajas, compras, stock, productos y carta | Turno manual, zonas, compras, proveedores, insumos, recetas y combos; atenciones vía API | Horarios, funciones temporales admitidas y catálogos operativos | Quitar otro asistente, cancelar compra sin recepción, anular consumo permitido, bajas de catálogos | Sin gestión de usuarios/roles permanentes ni analítica exclusiva de Admin; sin cobro salvo función Caja |
| MESERO | Atención | Mesas, carta vigente y sus atenciones del turno | Mesa/para llevar, borradores y envíos | Cantidades, nota y persona en borrador; comensales/nombre de atención | Quitar borrador; anular enviado si estado lo permite | No opera atención ajena; no modifica carta/inventario ni cobra; preparado final bloqueado |
| COCINA | Preparación | Envíos del turno por atención y zonas | Registros de inicio y preparación, no alta de productos | Checks y confirmación final de sus preparaciones | No anula desde su monitor | Otra preparación en proceso tiene responsable; Admin conserva intervención |
| CAJA | Cobro y efectivo | Cuentas cobrables del turno, pagos, boletas y su sesión/historial | Sesión, cobro, movimiento y comprobante simulado | Datos del cobro antes de confirmar, conteo/observación al cerrar | Sin devolución ni anulación implementada | No cobra antes de Pedido terminado; no opera sesión ajena ni importa consumo en borrador |
| Empleado sin usuario | Personal registrado | Sin consulta autenticada | Sin acciones del sistema | Sin acciones | Sin acciones | El cargo no sustituye cuenta/rol |

### 3.3 Aplicación efectiva de permisos

SecurityConfig permite sin JWT solo POST de login/verificación MFA, GET de imagen de producto, handshake de socket con pase y /error. Todo lo demás exige autenticación. Empleados y Usuarios exigen rol permanente ADMINISTRADOR; productos, recetas, compras, proveedores e inventario exigen ADMINISTRADOR/SUPERVISOR en controladores. Las rutas de lectura de carta vigente, zonas y pedidos incluyen los roles operativos concretos que se detallan en el catálogo REST.

CocinaService y CajaService admiten rol permanente correspondiente, ADMINISTRADOR o función temporal vigente; además comprueban cuenta activa, turno y propiedad. Otros controladores conservan expresiones estáticas hasRole/hasAnyRole: que el guard Angular permita un panel por funcionActual no convierte automáticamente esa función en autoridad permanente del JWT. La matriz de API de la sección 24 registra esta distinción, sin atribuir a una función temporal todos los permisos administrativos de su panel.

PanelLayout refresca /auth/me cada 20 segundos y al entrar; rolGuard también lo consulta al navegar. El usuario conserva su rol permanente. Si trabaja en otro panel se ofrecen enlaces al panel propio y al asignado. En Administrador, «Volver a Administrador» conduce a /admin/accesos, incluso desde Caja; no cambia identidad ni crea sesión de otra persona. Cerrar sesión limpia el JWT de la pestaña y navega a login; no hay endpoint de logout/revocación individual.

## 4. Empleados y cuentas: estados y conservación

Empleado tiene nombres, apellidos, DNI, teléfono, correo personal, cargo, activo, archivado y fechas. Usuario se vincula obligatoriamente a un empleado, tiene username, hash de contraseña, rol, estados y MFA. La relación es un empleado con cero o una cuenta; usuarios.empleado_id es NOT NULL y UNIQUE en SQL. El alta administrativa requiere empleado activo/no archivado y sin cuenta. El bootstrap inicial también crea su empleado asociado, con cargo Otro y sin DNI; no crea un usuario huérfano. El username se normaliza y no es el correo del empleado.

Inactivar empleado conserva su fila y desactiva la cuenta en la misma transacción. Archivar empleado conserva historial, fecha de baja y archiva su cuenta. Reactivar empleado no activa automáticamente el usuario. No se puede quitar un DNI ya registrado al editar; los registros antiguos sin DNI se tratan expresamente. Cambiar nombre del empleado sincroniza nombre/apellido de su cuenta.

Usuarios activos/inactivos y empleados activos/inactivos son estados diferentes. Archivado es baja lógica y no se revierte desde Editar/Activar. El frontend muestra archivados dentro de la consulta de inactivos, con su marca y fecha, y los excluye del listado operativo normal. Hay protección contra inactivación/archivado de la propia identidad y contra perder el último administrador activo; también se aplica al dar de baja su empleado.

## 5. Autenticación, MFA y recuperación

### 5.1 Creación y primer factor

El Administrador registra una cuenta para un empleado existente: username, contraseña inicial, confirmación en UI, rol y estado. Las contraseñas de creación/restablecimiento admiten 8–72 caracteres en backend y se guardan con BCrypt. No hay registro público, correo de activación, recuperación por email ni login social.

/login conserva el formulario de username y contraseña. Exige ambos, permite mostrar/ocultar contraseña, bloquea doble envío, marca campos inválidos y presenta errores. Al recibir el primer factor correcto se limpia la contraseña del formulario. AuthService.login limpia cualquier sesión anterior y devuelve un paso MFA; no guarda JWT. Un usuario inactivo o archivado no puede completar el acceso.

### 5.2 Configuración inicial

1. AuthenticationManager verifica username/BCrypt. AuthService no registra todavía último acceso ni asistencia.
2. MfaService bloquea el usuario y comprueba la versión obtenida por el primer factor. Si no hay secreto pendiente, genera uno aleatorio y lo cifra.
3. Genera desafío opaco aleatorio de 256 bits, expira a los cinco minutos; en SQL se guarda solo SHA-256, versión MFA, huella del hash de contraseña, fase, intentos y consumo.
4. Devuelve CONFIGURAR_2FA, desafío, expiración, QR PNG data URL y clave manual. El QR se genera en el servidor con ZXing y URI otpauth; no llama a una web de QR.
5. La pantalla explica el uso del autenticador y presenta QR. La clave manual puede mostrarse/ocultarse, formatearse y copiarse; hay confirmación visual de copia y contador de tiempo restante.
6. El trabajador escanea o ingresa la clave en Google Authenticator, Microsoft Authenticator, 2FAS u otra aplicación TOTP compatible.
7. Introduce seis dígitos en casillas individuales. La UI filtra números, avanza el foco, permite retroceso y pegado de código completo. Antes de enviar exige seis dígitos.
8. POST /auth/mfa/verificar vuelve a comprobar desafío, cuenta, contraseña/versiones, fase y código. Solo al acertar activa MFA, genera recuperación, consume desafío y crea el JWT normal, último acceso y asistencia si existe turno abierto.
9. La UI muestra diez códigos de recuperación una vez, permite descargarlos a un TXT y ofrece «Ya los guardé, entrar». El JWT ya se entregó después de verificar ambos factores; la confirmación de guardado controla la navegación, no constituye un tercer factor.

### 5.3 Siguientes accesos

Contraseña correcta devuelve VERIFICAR_2FA, desafío y expiración; no devuelve QR ni secreto. El trabajador ingresa código TOTP o cambia a recuperación. Se mantiene opción de volver al formulario de contraseña; abandona el paso local sin iniciar una sesión definitiva. Una respuesta 401 de estos pasos se presenta como error de intento y no activa el cierre genérico del interceptor.

TOTP usa HMAC-SHA1, secreto de 20 bytes Base32, seis dígitos, intervalo de 30 segundos y tolerancia de un paso anterior/posterior. Se guarda el último paso aceptado; no se admite reutilizarlo ni siquiera entre configuración y siguiente login. El servidor y autenticador necesitan relojes coherentes. No se valida por SMS ni correo.

### 5.4 Recuperación y restablecimiento

Los diez códigos se generan con aleatoriedad de alta entropía, 16 caracteres Base32 agrupados en cuatro bloques. SQL conserva SHA-256 de usuario:codigoNormalizado, no texto claro; usado_en permite consumo de una sola vez. La operación se serializa por usuario y actualiza solo un código todavía no usado. Es necesario haber superado contraseña y tener MFA activo. No sirve para activar por primera vez sin verificar el TOTP inicial.

El formulario de recuperación usa cuatro bloques de cuatro caracteres, admite mayúsculas y pegado, y explica el uso único. Un código consumido no vuelve a entrar. No hay pantalla para consultar códigos antiguos ni generación adicional autoservicio en una cuenta ya activada.

Usuarios muestra solo Activo/Pendiente del segundo factor. Restablecer 2FA abre confirmación; backend exige Administrador activo, borra desafíos y recuperación, elimina secreto/estado anterior, registra quién/cuándo restableció e incrementa versión MFA. El siguiente primer factor exige configurar un QR nuevo. El Admin no conoce el secreto ni códigos anteriores. Restablecer la propia MFA cierra la sesión del frontend; si el único Admin pierde autenticador y todos sus códigos, no existe bypass público implementado.

### 5.5 Protección, límites y vigencias

- MFA_ENCRYPTION_KEY es Base64 de 32 bytes, externa y diferente de JWT_SECRET. AES-256-GCM usa IV aleatorio, etiqueta autenticada y contexto del usuario. El texto cifrado tiene versión; no hay clave embebida ni derivación desde JWT. El backend rechaza iniciar sin una clave válida.
- Se admite un máximo de cinco desafíos vivos por usuario; se limpian vencidos/consumidos al iniciar otro. Un desafío tiene cinco intentos de verificación.
- Ocho fallos MFA acumulados bloquean quince minutos; fallos/bloqueo se persisten en Usuario y no se pierden por responder 401 ni al obtener otro desafío.
- LimitesLogin conserva en memoria límites de 60 solicitudes/minuto por IP y ocho fallos de contraseña por cuenta en quince minutos; su estructura es acotada. Estos límites de memoria reinician con el proceso; el bloqueo MFA en SQL no.
- JWT HS256 tiene emisor la-ramadita, sujeto username, rol, mfa=true y mfaVersion; duración predeterminada 480 minutos. No hay refresh token.
- Cada petición con JWT recarga cuenta/rol actual y exige MFA activo y versión coincidente. Restablecer MFA, cambiar contraseña/identificador/rol o dar de baja puede invalidar versiones anteriores. Los JWT previos a MFA se rechazan.
- Solo después del segundo factor se actualizan fechaUltimoAcceso y asistencia. El token se guarda en sessionStorage, el usuario en memoria. Desafío, QR, secreto y recuperación no se guardan en localStorage/sessionStorage.
- Respuestas de autenticación llevan no-store; DTO de acceso ocultan sus valores en toString; no se habilitan logs de cuerpos/códigos o parámetros JDBC sensibles. El documento no reproduce material real de acceso.

Trazabilidad: seguridad/config, seguridad/service y seguridad/mfa; usuarios/model/Usuario.java; auth/login y auth.service.ts; migración V20.

## 6. Rutas, navegación y comportamiento común

| Ruta | Pantalla/componente real | Acceso visual |
| --- | --- | --- |
| / | Redirección de inicio según sesión y función/rol | Todos |
| /login | Login y pasos MFA en el mismo componente | Sin sesión válida |
| /admin | AdminDashboard | Administrador |
| /admin/empleados | AdminEmpleados | Administrador |
| /admin/usuarios | AdminUsuarios | Administrador |
| /admin/reportes | AdminReportes, pestaña Productos inicial | Administrador |
| /admin/control-caja | AdminControlCaja | Administrador |
| /admin/accesos | AdminAccesos | Administrador |
| /supervision | SupervisionInicio | Supervisor/Admin o función permitida por guard |
| /supervision/turnos | SupervisionTurnos | Mismo panel |
| /supervision/zonas | SupervisionZonas | Mismo panel |
| /supervision/compras | SupervisionCompras | Mismo panel |
| /supervision/inventario | SupervisionInventario | Mismo panel |
| /supervision/productos | SupervisionCarta; menú visible «Menús» | Mismo panel |
| /mesero | MeseroSalon | Mesero/Admin o función temporal |
| /mesero/llevar | MeseroPedidos, lista de mesas y para llevar | Mismo panel |
| /mesero/llevar/:id | MeseroPedido para atención para llevar | Mismo panel y acceso a atención |
| /mesero/mesa/:mesaId | MeseroPedido para mesa | Mismo panel y acceso a atención |
| /mesero/alertas | MeseroAlertasPagina | Mismo panel |
| /cocina | CocinaInicio | Cocina/Admin o función temporal |
| /cocina/historial | Proximamente; no historial funcional | Mismo panel |
| /caja | CajaInicio con vista control, «Mi caja» | Caja/Admin o función temporal |
| /caja/cobros | CajaInicio con vista cobros | Mismo panel |
| /caja/comprobantes | CajaInicio con vista comprobantes | Mismo panel |

Redirecciones de compatibilidad: /inicio→raíz; /supervision/operacion→zonas; /supervision/ventas y reportes→Inicio; /cocina/pedidos→Cocina; /caja/control→Mi caja; /caja/pagos, division y alertas→Cobros. La ruta desconocida vuelve a raíz. Estas redirecciones no son módulos adicionales. Las rutas de pedido incluyen canDeactivate para comprobar salida sin consumo; ir a login omite esa comprobación de salida.

PanelLayout ofrece menú lateral en escritorio, rail en tablet y navegación inferior en móvil. Presenta nombre/iniciales, rol y correo personal o username, fecha operativa, cierre de sesión y acceso de regreso cuando corresponde. Mesero/Cocina/Caja aportan su propia cabecera compacta. El menú de Mesero muestra cantidad de alertas sin leer y globo de aviso.

Dialogo se cierra por X, fondo o Escape, además del botón del contenido; el componente padre puede impedir cierre durante una operación. Tiene ancho normal/ancho y cuerpo con desplazamiento según SCSS. Cancelar un formulario descarta su edición no enviada; nunca revierte una operación que ya confirmó backend. Los listados distinguen «sin registros» de «sin coincidencias» cuando el componente dispone de ambas condiciones. Los mensajes de error vienen de ApiExceptionHandler/mensajeDeError, no de acceso directo a SQL.

## 7. Administrador: Dashboard

Ruta /admin. Consulta GET /api/v1/admin/analitica mediante crearConsultaAdmin; no genera muestras de ventas. Selección inicial: Esta semana y Ambos. Permite Hoy, Ayer, Esta semana, Este mes y Rango personalizado; al seleccionar rango aparecen Desde/Hasta. La unidad puede ser Ambos, Restaurante o Pollería. Un rango inválido presenta error y no realiza consulta. Cargando y error con Reintentar se distinguen de una respuesta sin ventas.

### 7.1 Tarjetas y fuente de cada cálculo

| Elemento | Significado y fuente real |
| --- | --- |
| Ventas cobradas | Suma de pagos confirmados de atenciones cerradas, con consumo positivo de líneas activas enviadas y pago acumulado al menos igual al consumo; se seleccionan por fecha_fin de atención |
| Cuentas pagadas | Número de esas atenciones, una por mesa atendida o pedido para llevar; no número de cobros, boletas, personas ni líneas |
| Promedio por cuenta | Ventas cobradas / cuentas pagadas, redondeado a céntimos en frontend; cero sin cuentas |
| Hora pico/Horas pico | Horario calculado desde intervalos de atenciones MESA; no desde el breve estado OCUPADA de apertura ni por dinero cobrado |

La consulta SQL agrega consumo y pagos por separado antes de unirlos: no multiplica montos al juntar productos y medios. Consumo suma cantidad × precio_unitario de pedido_detalle activo, sin BORRADOR/CANCELADO, solo padre_id nulo. Las entradas hijas incluidas no duplican precio. Las cuentas cerradas sin consumo o sin pago suficiente no cuentan como ventas pagadas. Pagos parciales de una atención todavía abierta no cuentan en esta cohorte, aunque sí se incluyen en recaudación de Control de caja.

Las tres primeras tarjetas muestran variación porcentual contra la referencia seleccionada salvo rango personalizado. El código evita dividir por cero y usa texto neutral/sin base de comparación. Sus valores monetarios viajan en céntimos y se muestran en soles. «Promedio por cuenta» no significa ganancia ni precio promedio de cada plato.

### 7.2 Fechas y comparaciones

Se usa el día de America/Lima. Hoy y Ayer comparan con el mismo día de semana siete días antes. Esta semana comprende lunes hasta hoy y compara el intervalo equivalente de la semana anterior. Este mes comprende el primero hasta hoy y compara los mismos números de día del mes anterior, limitando al último día existente. Rango personalizado es inclusivo y no solicita referencia. Si las fechas comparadas cruzan de año o corresponden a otro año, el mensaje incluye año para identificarlo. El texto de contexto informa fechas, sin repetir unidad, ya visible en el filtro.

Esta política es propia del Dashboard. Reportes/Control de caja comparten el rango base con periodo anterior inmediato de igual cantidad de días cuando solicitan comparación; no debe atribuirse a todo el sistema la misma referencia del Dashboard.

### 7.3 Hora pico de ocupación

AnaliticaService devuelve mesa_id, unidad, fecha_inicio y fecha_fin de atenciones MESA que se cruzan con el rango. Las abiertas terminan provisionalmente en generadoEn. ocupacionPorHora une intervalos solapados de la misma mesa y usa segmentos [inicio, fin): terminar una atención y abrir otra al mismo instante no duplica ocupación.

Para un día elige la hora con mayor máximo de mesas simultáneas. Para varios días elige la hora con mayor promedio temporal de mesas ocupadas sobre el tiempo observado de esa hora, incluyendo intervalos de cero. En empate, la búsqueda toma la primera hora. No limita el denominador a los horarios de horario_operacion. Cuenta desde abrir la atención hasta cerrarla por pago/salida, incluyendo toma de pedido, espera, preparación y pendiente de cobro. Es aproximación a permanencia, no sensor físico ni conteo de personas.

Con Ambos muestra una hora por negocio, con su nombre; con una unidad, solo su horario en grande. Debajo dice «Horario con más afluencia». Sin ocupación muestra «—» y «Sin ocupación registrada». La tarjeta actual no presenta cantidades de mesas ni comparación numérica contra la semana anterior, aunque la API pueda devolver ocupaciones de referencia.

### 7.4 Gráficos, tabla y avisos

- «Tus ventas por hora» para un día o «Tus ventas por día» para varios: agrega la misma cohorte de cuentas cerradas por fecha/hora de cierre. Azul/verde distinguen Restaurante/Pollería. Fondo inicial y movimientos no se incluyen.
- Dona «Cuánto vendió cada negocio» en Ambos: proporción del dinero de cada unidad. En una sola unidad cambia a «Ventas en mesas y para llevar», reparto monetario por modalidad.
- «Resumen de ventas»: Negocio, Dinero cobrado, Cuentas pagadas y Promedio por cuenta; fila por unidad visible, variación monetaria porcentual cuando hay referencia. «Ver análisis» lleva a /admin/reportes?vista=dia.
- «Para tener en cuenta»: número de cierres con diferencia dentro de las fechas, con enlace a Control de caja; stock actual de insumos activos estrictamente menor al mínimo, inventario compartido, con enlace a Inventario; cuentas actualmente PENDIENTE_PAGO con saldo y cantidad, con enlace a /caja/cobros. Las dos últimas alertas no reconstruyen el estado histórico del rango.

Sin ventas los totales son cero, las tablas/gráficos muestran su vacío y la hora pico usa su propia fuente: puede haber ocupación sin cuentas pagadas. No hay proyección futura, presupuesto, utilidad, margen, satisfacción ni clientes recurrentes.

Trazabilidad: paneles/admin/dashboard; analitica/admin-consulta.ts, admin-datos.ts, hora-pico.ts y grafico-admin; backend/reportes/service/AnaliticaService.java.

## 8. Administrador: Reportes / BI

Ruta /admin/reportes. Filtro inicial Este mes/Ambos. Mismos cinco periodos y unidades; hasta 366 días por petición. Las pestañas son Productos (inicial), Horarios de atención, Importes por día y Análisis inteligente. El query param vista puede seleccionar cualquiera de las cuatro. Cambiar pestaña trabaja con la respuesta ya consultada; cambiar fechas/unidad vuelve a consultar.

### 8.1 Productos

Dos botones ordenan Por importe o Por cantidad, inicial importe. Ranking horizontal de ocho productos con más dinero o unidades; dona por categoría; tabla completa con Producto, Categoría, Unidades, Importe cobrado y Participación. La cantidad suma líneas raíz activas de las cuentas pagadas del rango; el importe usa precio histórico × cantidad. Componentes y entradas incluidas no vuelven a contarse. Se muestra «No hay productos vendidos en este periodo» sin líneas.

Nombres, categoría y ámbito del producto proceden del catálogo actual; el precio corresponde al pedido. El producto raíz de un menú criollo es el segundo con precio de menú, no necesariamente la fila técnica «Menú Criollo». Un combo permanece como producto vendido; no se infiere venta independiente de sus recetas componentes. La participación divide el importe del producto por el total cobrado de la consulta. No existe buscador de producto en esta pestaña, exportación BI ni costo/margen por plato.

### 8.2 Horarios de atención

Muestra hora más alta por dinero, barras de cobros por hora y dona de cantidad de cuentas pagadas Mesa/Para llevar. «Hora más alta» aquí no es el KPI de ocupación del Dashboard: la fuente son fechas/horas de cierre de cuentas pagadas. En Ambos las barras separan azul Restaurante y verde Pollería; con una unidad muestran su serie.

El mapa «Días y franjas con más movimiento» tiene doce columnas de dos horas (0–2 hasta 22–24). Para rangos de hasta siete días presenta una fila por fecha seleccionada, incluyendo sus ceros. Para rangos mayores agrupa los mismos días de semana; indica cuántos lunes, domingos, etc. se suman. La intensidad azul representa dinero y el recuadro destaca la celda máxima positiva. Tooltip informa día, franja y soles; la leyenda explica que los días agrupados no representan un solo día. No cuenta aforo ni comensales.

### 8.3 Importes por día

Tabla con fecha, Restaurante/Pollería según filtro, total cobrado y cuentas. Se ordena por fecha descendente y genera filas de días con ventas; no es el historial íntegro desde la primera instalación ni una lista individual de boletas. Sin ventas aparece estado vacío. No tiene edición ni operación financiera.

### 8.4 Análisis inteligente

Texto y tarjetas calculados en Angular con los mismos registros: total, cantidad de cuentas, promedio, variación cuando existe base previa, negocio con mayor importe, producto con mayor dinero, producto más pedido si es distinto, hora con más dinero y franja/día fuerte. El título y fechas responden al periodo. Vacío o fechas inválidas muestran texto correspondiente y sin conclusiones inventadas.

Es una lectura determinista; no hay servicio de IA, modelo entrenado, recomendador externo ni cálculo de ganancia. La comparación base es el intervalo inmediato anterior de igual duración; un rango personalizado no compara. El comentario antiguo de FiltrosConsulta que habla de conexión futura no describe el comportamiento HTTP actual.

## 9. Administrador: Control de caja

Ruta /admin/control-caja, solo lectura. Selección inicial Esta semana/Ambos. KPI: Total recaudado, Faltantes de efectivo, Sobrantes de efectivo y Cierres con diferencia. Recaudado suma pagos CONFIRMADO por fecha_pago dentro del rango, incluidos pagos parciales; no exige atención cerrada. Faltantes y sobrantes se suman por separado de sesiones cerradas en el rango, sin compensar entre sí.

La dona distingue Efectivo, Yape, Plin, Tarjeta y Transferencia con sus importes. «Cierres de caja» compara efectivo esperado con contado: por cierre en un día, por día hasta siete días, por bloques semanales en consultas mayores. Dentro de un mes los bloques son 1–7, 8–14, etc.; en rangos de varios meses se agrupan por lunes. Las barras se basan en fecha de cierre. Si un grupo combina faltantes y sobrantes, el texto es «Con diferencia» aunque la suma neta sea cero.

La lista «Sesiones de caja» permite buscar por texto Caja/ID, cajero o negocio y filtrar Todas, Con diferencia, Abiertas o Cerradas; muestra ocho filas por página, navegación anterior/siguiente y reinicia página al cambiar filtros. Estados derivados: Abierta, Faltante, Sobrante o Cuadrada. Su respuesta incluye sesiones cuyo intervalo de apertura se cruza con el rango; no solo las inauguradas en esas fechas. Los importes de detalle pertenecen a toda esa sesión, no a una fracción de sesión recortada por el rango.

«Ver» abre detalle con negocio, responsable, fechas, fondo, medios de pago, ingresos/egresos, esperado/contado/diferencia y observación/responsable de cierre. Los movimientos muestran tipo, monto, fecha, motivo y usuario. Cerrar el modal no cambia datos. No hay botones para cobrar, modificar el conteo, cerrar la sesión de otro cajero, devolver o borrar. Los estados vacíos y errores/reintento son propios de la consulta.

Efectivo esperado = fondo inicial + pagos en efectivo + ingresos − egresos. Digitales no aumentan el efectivo físico. Diferencia = contado − esperado. En sesiones abiertas se calcula esperado actual; en cerradas se conserva el esperado del cierre.

## 10. Administrador: Empleados, Usuarios y accesos

### 10.1 Empleados

/admin/empleados obtiene /empleados y /cargos. Búsqueda por nombre completo o DNI sin tildes/mayúsculas; filtro Cargo con todos los cargos y filtro Todos/Activos/Inactivos. La combinación es AND. Inactivos usa ordenación específica para bajas/archivados y luego nombre. La tabla presenta Nombre completo, DNI, Cargo, Teléfono, Correo personal, Tiene usuario, Estado y Acciones; tarjetas equivalentes en móvil.

Acciones: Registrar empleado; para filas no archivadas, lápiz para editar y eliminar con confirmación; para archivadas, ojo para ficha de solo lectura. La ficha archivada muestra nombre, DNI, cargo, teléfono, correo y fechas de registro/archivo. No se encontró un botón de crear usuario dentro de esa ficha: Usuarios sí admite la URL con crear=1&empleado=id para precargar un alta. Registrar empleado no crea cuenta automáticamente.

Formulario: nombres/apellidos, DNI, teléfono opcional, correo personal opcional, cargo y activo. Mínimo dos caracteres en nombres/apellidos; DNI de ocho dígitos al crear; teléfono vacío o 6–15 dígitos; correo válido; cargo seleccionado. Al editar un registro antiguo sin DNI se permite conservar ausencia; no se puede quitar uno ya registrado. Confirmar guarda, muestra aviso, cierra y recarga; error conserva diálogo y mensaje. Cancelar/X descarta campos. Eliminar archiva y conserva el historial; backend puede rechazar propia cuenta o último administrador. Los estados se presentan con badges activo, inactivo y archivado/fecha. No hay pantalla de gestión de nómina ni CRUD de cargos.

### 10.2 Usuarios y accesos

/admin/usuarios obtiene usuarios y empleados para vincular. Busca por nombre de empleado o username; filtra rol permanente y Todos/Activos/Inactivos. Tabla: Empleado, Username, Rol permanente, Estado, Último acceso, 2FA y Acciones. «Nunca»/equivalente se usa sin fecha de acceso. La versión móvil repite los datos relevantes, incluido MFA.

Agregar usuario abre selección de empleado activo/no archivado sin cuenta; parámetros de URL pueden fijarlo. Se informa empleado, username, contraseña/confirmación, rol y estado. Mostrar/ocultar clave es un control del formulario. La confirmación debe coincidir. Username mínimo tres caracteres; contraseña mínimo ocho y límites de backend. Editar conserva empleado y modifica username/rol/activo. Cambiar contraseña es una acción/modal separado que usa PATCH password. Eliminar abre confirmación y archiva, sin borrado físico. No hay asignación de varios roles permanentes a una cuenta.

Restablecer 2FA presenta consecuencias y confirmación, estado de envío y error; no abre QR del trabajador. La lista solo indica Activo/Pendiente. En caso propio, logout tras éxito; en otro usuario, aviso y recarga. No se activa MFA desde este listado ni se consultan códigos. Las restricciones del servicio siguen vigentes aunque el botón se vea.

### 10.3 Accesos operativos

/admin/accesos presenta accesos a Supervisión, Mesero, Cocina y Caja con descripciones. Navega a sus rutas con el mismo usuario ADMINISTRADOR. No es administración de contraseñas ni suplantación. En los paneles operativos el enlace de retorno lleva a esta pantalla junto a la identidad. Los formularios de recetas/imágenes se usan al entrar a Supervisión, no en un segundo catálogo duplicado dentro de Admin.

## 11. Supervisor: Inicio y monitoreo

/supervision usa OperacionService, TurnosService y servicios de insumos/compras/personal. La cabecera muestra contexto del día/turno. Las tarjetas y enlaces resumen turnos/personal, compras por recibir, stock bajo/agotado y actividad. El monitoreo se divide en Cajas, Cocina y Mesas y atención, con tablas de escritorio y presentaciones móviles.

La fuente GET /supervision/operacion devuelve pedidosEnCurso, pedidosAtendidos, ventas y tres listas. Es importante conservar su semántica real: ventas suma CajaCobro.monto entre inicio/fin del día de Lima, sin filtro de unidad del turno en esa suma; pedidosAtendidos cuenta pedidos PREPARADO por fecha de preparación en ese día. No cuenta atenciones pagadas/cerradas como el Dashboard de Admin. Las listas operativas sí se construyen desde el turno actual. El texto visible no debe usarse para inferir un cálculo distinto al de OperacionService.

«Pedidos en curso» cuenta envíos con líneas activas en ENVIADO_COCINA/EN_PREPARACION, no una sola tarjeta por atención. Cocina agrupa envíos por atención para su lista y muestra código, origen, mesero, productos, estado y espera desde primer envío. Ojo abre detalle de pedido y Cerrar lo descarta sin modificar. No inicia preparación desde la tabla de Supervisor.

Cajas muestra sesión, unidad en el campo zona, responsable, apertura, Abierta/Cerrada y cobrado de la sesión. Busca ID/#ID, responsable y zona; filtros Todas/Abiertas/Cerradas. No es una caja física creada a partir del número de cajas de Zona. Cocina busca código, origen, mesero o productos; filtros Todos/Nuevos/En preparación/Preparados. Mesas busca nombre/número, zona, mesero o código de pedido; filtros Todas/Ocupadas/Libres/Por cobrar; muestra responsable, pedido, tiempo y consumo cuando corresponde.

Los avisos de pedidos/caja disparan recarga de operación; Inicio también vuelve a consultar operación cada 30 segundos. Los catálogos se consultan al inicializar y en acciones propias. El reloj visual se actualiza sin registrar cambios de negocio. Los vacíos distinguen no tener cajas/pedidos/mesas de no obtener coincidencias. No hay comparación diaria de ventas aprobada implementada en este servicio ni panel BI completo de Supervisor.

## 12. Supervisor: Turnos y personal

/supervision/turnos muestra dos horarios base, turno actual, estado/caja, responsable y cierre; sección Personal con nombre, usuario, rol permanente, función actual, hora de ingreso y acciones. Busca nombre/username; filtra por función actual. No lista indiscriminadamente todos los empleados: usa asistencias de cuentas al turno vigente.

Editar horario abre Hora de inicio/Hora de fin, campos time; Guardar envía formato HH:mm para RESTAURANTE/POLLERIA. Cancelar no modifica. «Iniciar turno» solo se habilita cuando cerrado; inicia manualmente la unidad prevista y atribuye responsable. «Preparar cierre» solo en activo; pasa EN_CIERRE y avisa a paneles operativos. «Finalizar turno» solo en cierre; consulta impedimentos y muestra confirmación o lista/mensaje de pendientes con Entendido. Cajas abiertas, cocina/atenciones pendientes impiden finalizar. El horario excedido es advertencia derivada del reloj, no un cierre automático.

Asignar función abre selector. Supervisor puede elegir MESERO/COCINA/CAJA; Admin también SUPERVISOR. ADMINISTRADOR no es función temporal. Se puede «Volver a función permanente» enviando función vacía/nula. Quitar del turno abre confirmación y elimina asistencia; no elimina cuenta ni revoca por sí solo el JWT. Un login completo posterior vuelve a registrar ingreso si el turno continúa. No existe control de jornada/remuneración asociado.

La propia fila no ofrece asignar/quitar; backend compara IDs y lo rechaza, también para Admin. Supervisor no gestiona un administrador. Las funciones se guardan en turno_asistencia y no cambian usuarios.rol_id. Horas, responsables automáticos y reglas de apertura se desarrollan en sección 17.

## 13. Supervisor: Zonas y mesas

/supervision/zonas presenta una card por zona con nombre, activo/inactivo, cantidades de mesas/cajas/cocinas y vista previa de numeración. «Nueva zona» y Editar abren nombre y tres cantidades enteras no negativas. Guardar crea/actualiza zona y sincroniza sus mesas. No existe en esta pantalla un formulario independiente por mesa ni asignación de cajero/cocinero a cada número físico.

La numeración es correlativa desde 1 dentro de cada zona. Aumentar cantidad crea mesas; reducir retira las últimas y se rechaza si están ocupadas. Activar/inactivar usa acción de estado; inactivar una zona con operación activa se bloquea. Eliminar solicita confirmación. La UI considera uso/historial para deshabilitar acciones; el backend exige ausencia de mesas en operación y las FK impiden borrar referencias históricas existentes. No se debe afirmar eliminación general de historia por borrar una zona.

Cajas/cocinas son cantidades de capacidad guardadas en Zona, no sesiones de caja ni identidades de cocina. La asociación operativa de un para llevar usa zona_despacho de Atención. Las mesas tienen activo, número y estado DISPONIBLE/OCUPADA/PENDIENTE_PAGO; el estado lo cambia la atención/cocina/pago, no un selector manual de salón. No hay buscador de zona en esta pantalla.

## 14. Supervisor: Compras, recepción y proveedores

### 14.1 Navegación y listados

/supervision/compras tiene tres vistas: Compras, Recepción y Proveedores. Cada una conserva búsqueda y paginación. Compras busca proveedor, contenido o código; recepción proveedor, producto, número y documento de proveedor; proveedores nombre, documento, celular o contacto. La recepción permite filtrar por recibir/recibidas según opciones del componente. La paginación calcula filas según ancho/alto de pantalla y reinicia al buscar. Las compras CANCELADA no salen en el listado API normal.

Compras presenta código, proveedor, contenido/resumen, fecha, total, estado y acciones de detalle/edición/eliminación según estado. Recepción presenta cantidades/avance y acciones Recibir u Ojo. Proveedores muestra identidad/documento, contacto, celular, estado y editar/eliminar. Sin registros y sin coincidencias se explican por separado.

### 14.2 Registrar y editar compra

El formulario elige proveedor activo y muestra fecha de registro deshabilitada; la fecha real la asigna backend. Tiene líneas de insumo, cantidad, unidad solo lectura e Importe de línea. «Agregar insumo» añade fila; quitar conserva al menos una en la UI. El total suma importes. Antes de HTTP el frontend calcula precio unitario = importe/cantidad; no debe confundirse Importe de la UI con costo_unitario SQL.

Backend exige proveedor activo para alta/nuevo proveedor, insumos activos, no repetir insumo, cantidad >=0.0001 y precio unitario no negativo. Genera código COMP- con secuencia SQL, usuario y fecha UTC, estado PENDIENTE. Registrar no cambia stock. Editar reemplaza proveedor/detalles solo si no hubo recepción; puede conservar proveedor histórico de esa compra aunque ya no sirva para nuevas. «Eliminar compra» cancela lógicamente, no borra, y solo antes de recibir.

Ojo muestra detalle, cantidades compradas/recibidas, unidad, precio, subtotales y estado. No es una acción de recepción. Confirmar guarda y cierra; error conserva el formulario; cancelar solo descarta lo no enviado.

### 14.3 Recepción

Recibir abre líneas con comprado, recibido acumulado y pendiente. «Recibir ahora» es editable; el check Completo rellena la cantidad pendiente. Inicialmente se propone recibir lo pendiente. Puede recibir distintas cantidades por línea y dejar otras para después. Confirmar envía IDs de compra_detalle y cantidades; backend conserva solo las positivas, exige al menos una y rechaza sobrepasar lo pendiente o recibir compra cancelada/completa.

Se bloquea compra y cada insumo afectado; se crea Recepcion con usuario/fecha, RecepcionDetalle por línea, aumenta cantidad_recibida y stock_actual y registra InventarioMovimiento ENTRADA_COMPRA con stock anterior/nuevo, cantidad, motivo y vínculo a compra_detalle. Todo confirma o revierte en la misma transacción. Compra queda PARCIAL o RECIBIDA; fecha de recepción final/estado se deriva de avance. Confirmar actualiza listas/stock/movimientos en UI. Cancelar no cambia inventario. No existe devolución de recepción implementada.

### 14.4 Proveedor

Registrar/Editar: Nombre/Razón social, Tipo DNI/RUC, Número, Celular opcional, Persona de contacto opcional y Activo/Inactivo. Cambiar tipo recorta el documento a su longitud; los controles filtran dígitos. DNI ocho, RUC once y celular nueve dígitos. No verifica dígito de RUC, SUNAT ni identidad externa. Backend normaliza texto, evita documento duplicado incluso si el proveedor está archivado y convierte vacíos opcionales a nulo.

Activo permite nuevas compras; inactivo conserva uso histórico. Editar puede cambiar estado; hay también API para alternarlo. Eliminar abre confirmación y archiva con fecha, sin borrar compras. Los archivados dejan el listado normal y no se reactivan desde Editar. No se incluye una agenda externa ni login de proveedor.

## 15. Supervisor: Inventario, recetas y combos

### 15.1 Insumos

/supervision/inventario abre Insumos y ofrece pestañas Insumos, Recetas, Combos y Movimientos. Insumos busca por nombre; combina estado ACTIVOS (inicial), INACTIVOS o TODOS en la petición backend. La API compara sin tildes/mayúsculas. Tabla: Insumo, Unidad, Stock actual, Estado y Acciones; el mínimo se consulta/edita en el formulario, no como columna independiente. Móvil usa filas/tarjetas equivalentes y paginación adaptativa.

Agregar insumo abre Nombre, Unidad, Stock mínimo y Stock inicial. Unidades: Unidad, Kilogramo, Gramo, Litro, Mililitro. Nombre requerido/único, cantidades no negativas; stock inicial nulo se trata conforme al constructor. Editar muestra stock actual deshabilitado: no permite escribir un ajuste de stock desde ese campo. Puede modificar nombre, mínimo y unidad compatible. La UI explica conversiones; backend convierte stock y cantidades de recetas/compras/recepciones/movimientos, con factores 1000 o 0.001 entre kg/g o L/ml. No convierte peso a volumen ni unidades a peso. Rechaza conversión que redondee a cero una cantidad asociada positiva.

EstadoStock: AGOTADO cuando stock=0; STOCK_BAJO cuando stock>0 y stock<=mínimo; NORMAL cuando supera mínimo. Es cálculo, no columna independiente. La alerta administrativa usa stock<minimo y por eso su recuento puede diferir al llegar exactamente al mínimo o tener mínimo cero.

Eliminar es híbrido: bloquea si participa en receta de producto activo o compra pendiente; si tiene historial en receta/compra/movimiento, desactiva y conserva; si nunca se usó, borra físicamente. La API responde 200 con el inactivado o 204 sin cuerpo cuando se borró. Inactivos muestra Reactivar; restaura activo, no modifica stock ni crea entrada. Nombre duplicado de un insumo inactivo también se rechaza, sugiriendo reactivar el existente.

### 15.2 Recetas

Lista nombre, tipo, dónde se vende y composición; búsqueda por nombre o por insumo incluido. Agregar/Editar abre ficha compacta con nombre, tipo de plato, ámbito Restaurante/Pollería/Ambos, foto y lista de insumos/cantidad/unidad. Selección de insumo usa activos; agregar/quitar filas; no deja quitar la última en UI. Exige al menos un insumo positivo, sin duplicados. La foto es opcional; el editor de imagen se describe en sección 16.

El formulario actual no tiene precio visible de receta: conserva el existente o envía cero al crear; la venta se configura en Menús. Guarda primero Producto/Receta, luego foto si se seleccionó; ante fallo de imagen conserva ID para reintentar. Cancelar selección no enviada descarta preview. «Eliminar receta» elimina su composición receta_detalle, no el Producto ni los pedidos históricos. Por tanto ya no aparece como producto con receta, aunque pueda conservar su identidad de catálogo/foto.

### 15.3 Combos

Lista combos activos con componentes y búsqueda por nombre o nombre de receta componente. Agregar/Editar abre nombre, ámbito (inicial Pollería), foto y recetas con cantidades. Se inicializan al menos dos filas; el selector excluye recetas ya elegidas en otra fila. UI exige cantidades enteras >=1; backend admite cantidades decimales positivas en ComponenteRequest y exige al menos dos recetas distintas, activas y con composición de insumos. No se puede usar el propio producto ni anidar combos.

No hay precio visible en esta ficha: conserva precio/usa cero al alta, y Menús fija precio de venta. Eliminar combo abre confirmación y desactiva el producto por API; conserva referencias históricas. No borra ni consume las recetas componentes. La imagen pertenece al combo vendible y no a cada relación componente.

### 15.4 Movimientos

La tabla muestra Fecha/hora, Insumo, Movimiento, Cantidad, Stock resultante y Origen. MovimientoResponse además devuelve unidad, stock anterior y usuario responsable; no todos aparecen como columna visible. Tiene paginación adaptativa, sin formulario de movimiento manual ni buscador/filtro visible propio. La API permite insumoId opcional, aunque la pestaña no expone un selector dedicado. Registra efectivamente entradas por recepción. El enum y SQL contemplan SALIDA_RECETA/AJUSTE_ENTRADA/AJUSTE_SALIDA, pero no se encontró flujo que los cree desde Cocina o un modal de ajuste.

## 16. Productos, cartas e imágenes

### 16.1 Conceptos y reglas de catálogo

Producto es la identidad vendible: nombre único, categoría, precio base, ámbito, activo e imagen_clave. Receta no es otra tabla cabecera: es el Producto con uno o más RecetaDetalle que relacionan insumos y cantidad por preparación. Insumo es existencia/material de inventario, no una línea vendible. Combo es Producto categoría COMBO con ProductoComponente, relación a otros productos con receta y cantidades. Carta es una selección nombrada por ámbito; CartaDetalle une producto, sección, precio_dia y estado. Un mismo producto puede participar en cartas; su foto es compartida.

Ámbito de Producto: RESTAURANTE/POLLERIA/AMBOS; Carta admite solo uno de los dos negocios. El precio efectivo de carta es precio_dia cuando no es nulo, si no precio base de Producto. Guardar pedido copia precio al detalle; cambiar carta después no modifica ese precio histórico enviado. Los selectores de configuración filtran productos activos y el alta de un detalle exige activo. Desactivar Producto no elimina automáticamente sus detalles previos: CartaResponse conserva esos detalles y PedidoService comprueba su presencia/estado de oferta. Disponibilidad AGOTADO pertenece al detalle de carta y bloquea nuevos pedidos; no es una baja laboral ni necesariamente stock calculado de insumos.

### 16.2 Pantalla Menús

/supervision/productos abre Restaurante y permite alternar Pollería. Restaurante tiene bloques Menú Criollo, Menú Ejecutivo, Platos Marinos y Bebidas. Pollería tiene Brasa, Chifa, Combos y Bebidas. Filtro Todos o selector de bloque; no buscador de texto. Cada bloque muestra nombre/precios, disponibilidad y Editar; alternar disponibilidad pone sus detalles AGOTADO/DISPONIBLE.

Criollo edita listas de Entradas y Segundos y un precio de menú. Ejecutivo edita platos ejecutivos y precio común. Los demás bloques editan producto y precio por fila. Los selectores filtran producto activo, categoría compatible, ámbito que cubra negocio y no repetidos; para combos exige composición. Agregar fila enfoca el nuevo selector; quitar elimina del borrador. Guardar fusiona solo las secciones del bloque con el resto de carta. Cancelar no guarda. Los precios negativos se normalizan a cero en UI y backend los rechaza si llegan negativos; nulo permite precio base.

Al cargar la unidad, el componente obtiene cartas y elige vigente o primera; si no hay ninguna, crea «Carta Restaurante»/«Carta Pollería». La primera carta del ámbito se marca vigente automáticamente. La UI actual no ofrece un gestor general de múltiples cartas/vigencias, aunque la API lo admite. Al guardar menú se asegura un Producto técnico «Menú Criollo» o «Menú Ejecutivo» de categoría MENU para almacenar precio común. No es un plato independiente seleccionable por Mesero.

Cambiar categoría retira detalles de carta incompatibles; CartaService también depura detalles incompatibles al consultar. Se valida sección/ámbito y producto activo, se deduplica producto+sección y solo hay una carta vigente por ámbito. No hay borrado completo de carta en la API actual.

### 16.3 Imágenes: estado actual comprobado

La carga visible está en Inventario → Recetas y Combos → Agregar/Editar, con EditorImagenProducto compacto. Ofrece seleccionar/cambiar, vista previa y quitar, muestra formatos/peso y recomendación. La pantalla Menús actual no importa ese componente ni presenta «Fotos de los productos». El manual previo sí lo menciona: se registra como diferencia histórica, no como función visible. Las bebidas con receta usan el editor de Recetas; un producto sin receta dispone de API de foto, pero no se encontró en Menús un control de carga para esa bebida sin receta.

Permisos de PUT/DELETE: ADMINISTRADOR o SUPERVISOR. Validaciones en navegador y backend: WebP, JPG/JPEG o PNG; archivo no vacío; máximo 1 MiB (1 048 576 bytes, rotulado 1 MB); ancho y alto máximos 1600; recomendación 800×800, relación 1:1. Cuadrado es sugerencia, no obligación. Extensión/MIME, nombre seguro, formato real y decodificación se validan; no admite SVG ni un ejecutable renombrado. El backend lee dimensiones antes de decodificar la imagen completa.

Se normaliza a JPEG RGB calidad 85%, máximo 800 por lado, conservando proporción, sin ampliar ni recortar; transparencia sobre blanco y sin metadatos/animación originales. Se almacena UUID.jpg, nunca el nombre original. SQL solo guarda Producto.imagen_clave NVARCHAR(100), nulo si no hay foto, índice único filtrado V19; no binario/base64/ruta del equipo.

AlmacenImagenesLocal guarda en CARTA_ARCHIVOS_DIR/productos; valor por defecto datos/carta relativo al directorio de ejecución. Ejecutando desde backend queda backend/datos/carta/productos. PRODUCTOS_ALMACENAMIENTO=local es el adaptador implementado. .gitignore protege ubicaciones habituales/fotos de usuarios y el adaptador escribe protección dentro de la carpeta personalizada. No se suben fotos como assets de Angular. El respaldo debe incluir carpeta y SQL por separado.

Reemplazar bloquea el Producto, escribe nueva clave y cambia referencia. Tras commit elimina archivo anterior; en rollback elimina nuevo. Eliminar quita referencia y retira archivo tras commit. Un fallo de limpieza se registra sin fingir rollback de SQL ya confirmado. La selección de foto y datos del producto son dos peticiones: si la foto falla después del alta, la ficha conserva el ID y selección para reintentar sin duplicar producto.

DTO de producto, receta y carta detalle entrega imagenUrl relativa; Angular acepta el prefijo previsto y añade environment.apiUrl. GET /productos/imagenes/{clave} devuelve solo archivo cuya clave está actualmente referenciada, JPEG, nosniff, caché pública de un día immutable. Valida clave/ruta y no publica un directorio arbitrario. Cada reemplazo tiene URL nueva.

Mesero recibe la URL a través de CartasService→PlatoCarta; FotoProducto carga diferido/asíncrono y muestra placeholder si no existe/falla. Su contenedor puede recortar visualmente con object-fit:cover. Una foto ausente no bloquea pedido. Cocina y Caja no muestran imágenes de productos.

AlmacenImagenesProducto separa guardar/leer/eliminar del proveedor. Es posible añadir adaptador Supabase Storage manteniendo clave/endpoint/DTO; no hay SDK, bucket ni integración Supabase en operación actual. No se migra SQL a PostgreSQL ni se guardan URLs firmadas vencibles en Producto. El evento CATALOGO_ACTUALIZADO actualiza carta del Mesero después de cambiar foto y al reconectar.

## 17. Turnos: funcionamiento automático y persistencia

horario_operacion tiene una fila por unidad con hora_inicio y hora_fin. V9 establece Restaurante 07:00–16:00 y Pollería 16:00–01:00 como horarios iniciales; son editables y no deben confundirse con los valores actuales de cada instalación. Turno tiene unidad, apertura/cierre UTC, estado y usuarios de apertura/cierre; apertura automática permite usuario_apertura nulo y se rotula «Apertura automática».

AperturaTurnoProgramada revisa cada minuto, zona America/Lima, y al ApplicationReadyEvent. TurnoService también comprueba apertura al consultar turno/personal o registrar ingreso. Solo abre si no existe ningún turno ABIERTO/EN_CIERRE global. Si la hora pertenece a la ventana, selecciona horario y abre automáticamente. Se admiten ventanas que cruzan medianoche; hora inicio=fin representa ventana completa. En comprobación normal evita repetir turno de esa unidad en el mismo día operativo; al arrancar se trata de manera específica la ventana vigente. No cierra automáticamente al llegar hora_fin.

Inicio manual exige ausencia de turno en curso y atribuye usuario; registra su asistencia. El siguiente negocio mostrado cuando cerrado es la otra unidad respecto al último cierre, o la ventana actual si todavía no hubo cierre. El reloj compara fin previsto para mostrar turno excedido. No existen turnos simultáneos independientes en ambos negocios dentro de este flujo.

Preparar cierre cambia ABIERTO→EN_CIERRE y emite TURNO_EN_CIERRE. Finalizar exige EN_CIERRE, ausencia de cajas abiertas e impedimentos por atenciones/pedidos; guarda cierre/actor. Los servicios todavía consideran EN_CIERRE como turno en curso: el estado no equivale a bloqueo automático de todas las nuevas operaciones. Al abrir/revisar se sanea salón de turnos ya cerrados: cierra atenciones residuales de esos turnos y libera mesas que ya no tienen atención abierta.

Asistencia nace después de un login completo con MFA, solo si hay turno; no se duplica al reingresar por la unicidad turno+usuario. turno_asistencia conserva hora_ingreso y funcion_temporal. Las funciones se resuelven solo contra turno vigente; tras cerrar se vuelve al rol permanente aunque los registros históricos se conserven. Quitar asistencia no borra Usuario ni Empleado. No hay tabla de entradas/salidas múltiples ni registro de logout como salida laboral.

Tablas: unidades_negocio, horario_operacion, turnos, turno_asistencia, usuarios; cierre consulta atenciones/pedidos/caja_sesiones y libera mesas cuando corresponde. Endpoints bajo horarios y turnos se inventarían en sección 24.

## 18. Mesero: salón, listado y alertas

### 18.1 Salón /mesero

Diseñado para móvil, con nombre/iniciales, unidad del turno, fecha, zona y cards de mesa. Consulta turno, mesas, atenciones accesibles y carta vigente. Las zonas se derivan de mesas activas; se conserva elección en localStorage lr.mesero.zona y se ajusta si desaparece. No se encontró buscador de texto de mesas en esta pantalla: se selecciona zona y mesa visualmente. Los números de resumen indican mesas activas, esperando y por cobrar.

Vista de mesa deriva de estado y líneas: Libre, Ocupada, Esperando pedido y Por cobrar; los tonos y textos diferencian condición. Puede mostrar comensales, consumo y tiempo. El tiempo empieza con primer envío a cocina, no al abrir mesa; antes no presenta minutos. Abrir libre crea Atención MESA con un comensal y usuario responsable, ocupa mesa y navega al pedido. Si ya tiene atención propia la recupera; una ocupada ajena informa que está a cargo de otro mesero. Backend impide doble atención aunque dos dispositivos abran a la vez.

### 18.2 Pedidos /mesero/llevar

Lista tanto mesas como para llevar, filtros Todos/Mesas/Para llevar y sus cantidades. Busca título/número/zona de mesa, código de atención, nombre para llevar o resumen de productos. Ordena atenciones por apertura descendente; cada fila muestra título, código, tiempo desde primer envío o Sin enviar, productos, total y estado derivado. No es un historial pagado: el listado API normal es de atenciones abiertas del turno accesibles al usuario.

«Nuevo pedido» crea atención PARA_LLEVAR con un comensal, sin mesa; navega al editor. El nombre puede completarse antes del envío. Tocar una fila abre mesa/:mesaId o llevar/:id con origen=pedidos, conservando regreso al listado. No hay dirección, repartidor, tarifa ni pedido creado por cliente externo. Sin turno se deshabilita nueva creación y se muestra contexto cerrado.

### 18.3 Alertas /mesero/alertas

Lista avisos recibidos de plato listo y preparación de cierre, ordenados del más reciente; muestra detalle, antigüedad y lectura. Abrir marca leída; «Marcar todas» cambia todas. El globo permite ocultar aviso sin marcarlo leído; el badge cuenta no leídas. La lista se guarda en memoria de MeseroAlertas, no SQL ni notificación push del sistema operativo. Recargar navegador no conserva la bandeja histórica. Plato listo se detecta comparando el cambio de líneas tras evento/socket; se deduplica por detalle. Cierre de turno usa un aviso específico.

## 19. Mesero: editor y datos guardados en cada paso

### 19.1 Carta y selección

MeseroPedido comparte /mesa/:mesaId y /llevar/:id. Presenta categorías según ámbito de carta y secciones con contenido: Restaurante Criollo/Ejecutivo/Marinos/Bebidas; Pollería Brasa/Chifa/Combos/Bebidas. Las categorías sin productos pueden ocultarse; no se agregan categorías de Restaurante a un turno Pollería. Sin carta mantiene lista vacía/aviso; no inventa platos.

Buscador filtra nombre de plato dentro de categoría. Tocar categoría limpia búsqueda y selección de entrada. Las cards muestran nombre, foto/placeholder, precio cuando no hay precio común y marca agotado; agotado impide agregar y muestra aviso. La API revalida disponibilidad al guardar/enviar.

Criollo elige primero Entrada o «Sin entrada», luego Segundo. La entrada seleccionada puede deshacerse antes de elegir segundo. Con entrada se crea padre segundo al precio común e hijo entrada de precio cero, misma cantidad/comensal. Sin entrada no se crea un producto ficticio ni un hijo de ID cero. Ejecutivo usa precio común de fila técnica de menú. Marinos/Brasa/Chifa/Combos/Bebidas usan precio efectivo correspondiente.

### 19.2 Personas, cantidades y notas

Atención comienza con un comensal; P1/P2/P3… elige a quién agregar. «Otra persona» aumenta cantidad y la guarda mediante PATCH Atención. La selección actual de persona se conserva en memoria; el número total y comensal_numero de cada detalle se guardan en SQL. Tocar persona en una línea de borrador cicla su asignación. Estas etiquetas no crean cuentas de clientes ni un cobro automático por persona.

Agregar producto crea línea local de cantidad uno y encola persistencia del borrador. +/− cambia cantidad solo en borrador; llegar a cero quita la línea. Nota abre hoja con texto, solo si BORRADOR; Guardar conserva observación y persiste; Cancelar retorna al ticket sin aplicar la nota editada. Los enviados no se reescriben por este formulario.

### 19.3 Ticket, cuenta y envío

El ticket/hoja muestra líneas, estado, cantidad, precio, persona, nota y total, acciones según estado y cantidad pendiente de envío. Puede abrir resumen de cuenta agrupado por comensal; es visualización de consumo, no precuenta oficial ni pago. No existe botón de entregar de Mesero ni solicitud de cobro que sustituya la confirmación de Cocina.

Cada cambio de borrador usa POST /atenciones/{id}/pedidos para obtener/reusar el borrador o PUT /pedidos/{id}. En SQL se guardan Pedido BORRADOR y sus detalles; un reemplazo de borrador puede cambiar IDs de detalle, pero no toca envíos anteriores. El frontend usa cola secuencial y versiones para que una respuesta vieja/socket no pise edición reciente. Muestra Guardando/Enviando y errores de guardado. No promete persistencia si se perdió red antes de la respuesta.

Enviar espera operaciones pendientes, guarda el borrador, POST envio revalida carta/disponibilidad y pasa ENVIADO_COCINA con fecha_envio. La tarifa copiada se conserva al enviar un borrador ya guardado. No admite vacío. Para llevar sin nombre abre hoja Cliente con campo; guardar nombre normalizado por palabra precede al envío. Después de enviar regresa a salón/listado de origen y limpia la hoja. Un envío adicional crea/reusa nuevo borrador, conserva otros pedidos de la misma atención y vuelve a estado de servicio pendiente.

### 19.4 Anular y reemplazar

BORRADOR se quita físicamente del borrador por edición. Enviado pendiente puede anularse con confirmación; se conserva detalle CANCELADO e historial. Reemplazar significa anular lo permitido y agregar otro producto/envío, no sobrescribir el enviado.

Platos dejan de admitir anulación al iniciar preparación de su envío. Todas las bebidas de categoría BEBIDA sí admiten anulación mientras envío ENVIADO_COCINA/EN_PREPARACION, aun con check PREPARADO individual; al confirmar Pedido terminado, envío PREPARADO las bloquea también. Un adicional no reabre esa posibilidad en envíos terminados. Si una línea o hija tiene cobro confirmado se bloquea cancelación. Anular un menú afecta padre e hijos y valida todos. La UI actual usa confirmación, sin formulario general para corregir precios ni pantalla de excepción autorizada posterior a preparación.

Al anular toda actividad de un envío se marca CANCELADO; se recalcula si atención puede pasar a cobro o debe continuar. Los mensajes «requiere autorización de supervisión» no significan que exista un endpoint para saltar ese bloqueo.

### 19.5 Salida y conservación

canDeactivate espera apertura/guardados para comprobar salida sin consumo. Si no hay productos activos ni borradores, POST salida puede cerrar Atención, poner fecha_fin y liberar mesa, conservando historial. Incluye todos los envíos anulados antes de preparación y la excepción de bebidas anuladas en preparación sin otro consumo. Si queda consumo, sale de la pantalla conservando atención. Si falla la comprobación necesaria, informa y puede impedir salida.

Cerrar navegador, recargar o desconectarse no ejecuta liberación; no hay botón Liberar. Una atención con consumo se cierra definitivamente al pagar saldo cero en Caja. El borrador vive en SQL, no solo en localStorage.

## 20. Cocina: monitor y preparación

/cocina obtiene GET /cocina/atenciones con unidad, turno abierto, zonas activas y tickets. Muestra selector de zona guardado en lr.cocina.zona, filtros Todos/Pendientes/Para llevar/Listos con cantidades, contadores de nuevos/en proceso, reloj y estado de conexión. No hay buscador de texto en el monitor actual. «Pantalla completa» usa Fullscreen API con entrar/salir y aviso si el navegador lo rechaza. Hay reintento de consulta ante fallo; no es el mecanismo principal de actualización.

Una tarjeta representa una Atención de mesa o para llevar y reúne sus envíos. Presenta código/origen, zona, mesero, nombre para llevar, antigüedad desde primer envío, responsable, productos/cantidades/notas y la entrada hija del menú cuando existe. CocinaResponse no desglosa ProductoComponente del combo ni entrega insumos de receta: el combo llega con su nombre como producto raíz. Agrupa platos con mismo producto, nota y estado de cocina; la agrupación visual no elimina registros individuales. Conserva cambios/anulaciones que el DTO presenta para distinguir consumo activo.

Estados visibles Nuevo (rojo), En proceso (anaranjado) y Listo (verde). Nuevos/en proceso se ordenan más antiguos primero; listos al final y más recientes primero. Las mesas aparecen en su zona; para llevar sin zona aparece en todas hasta que un cocinero inicia en una zona y afilia zona_despacho. Se puede cambiar zona para apoyar otra sala; no asigna un usuario distinto.

«Iniciar preparación» toma envíos nuevos activos, registra usuario/fecha y cambia pedidos/detalles a preparación con historial. Si ya está en proceso con otro cocinero, el servicio rechaza cambio salvo ADMINISTRADOR. El mismo responsable puede reintentar sin duplicar inicio. Nuevos adicionales durante preparación heredan responsable y bloqueo. Adicionales posteriores a Listo vuelven a Nuevo en la misma atención, manteniendo origen del reloj.

Checks individuales solo aparecen después de iniciar; durante proceso y listo se mantienen como presenta la tarjeta. Preparar detalle pone PREPARADO, preparado_por_usuario_id y fecha_preparado, y registra historial; si se selecciona padre incluye hijos. No se puede marcar cancelado, detalle ajeno o preparar antes de iniciar. El último check no confirma por sí solo envío completo.

«Pedido terminado» llama POST listo: prepara restantes activos, completa envíos, asigna fecha_preparado y sincroniza Atención. Si todos los envíos activos están preparados, Atención y mesa pasan PENDIENTE_PAGO/Por cobrar. Un adicional pendiente vuelve a servicio hasta otra confirmación. La actualización se anuncia por WebSocket. No hay botón de entrega del Mesero, captura de salida física del cliente ni consumo automático de stock en CocinaService. La ruta /cocina/historial es Proximamente, no una consulta histórica operativa.

## 21. Caja: pantallas, pagos y documentos

### 21.1 Mi caja /caja

La cabecera muestra usuario y unidad; la consulta /caja devuelve sesión propia abierta o última relevante, cuentas/cobros/boletas del contexto del turno, movimientos de sesión y una colección de cierres propios. El servicio Angular conserva esa colección, pero la plantilla actual no ofrece una tabla/selector de cierres históricos en Mi caja; la consulta administrativa sí tiene historial de sesiones. Abrir mi caja muestra Fondo de apertura; exige turno en curso y no tener otra sesión abierta. Fondo cero es válido. Confirmar crea CajaSesion con usuario/turno/fecha; Cancelar no crea nada.

Mi caja presenta tres tarjetas: Fondo de apertura, Total de cobros y Efectivo esperado; debajo, Cobrado por método y Actividad de caja. El desglose explica fondo, cobros en efectivo, entradas/salidas y cuánto debería haber en el cajón. Actividad combina cobros y movimientos con hora, detalle e importe con signo; sin operaciones presenta mensaje. En el modelo visual, si la sesión no está abierta, los acumulados operativos se ponen en cero; los cierres conservan sus valores persistidos para consulta. Entrada/salida de efectivo abre Operación Ingreso/Egreso, importe y motivo; exige positivo/motivo y no retirar más efectivo disponible. No es venta ni compra de insumo. Cerrar mi caja abre esperado, contado y observación; diferencia se recalcula al escribir. Si difiere, observación obligatoria. Confirma cierre, conserva esperado/real/diferencia, actor y fecha. Cerrar no paga cuentas pendientes ni cierra automáticamente turno. Se puede volver a abrir otra sesión si corresponde; nunca editar una ya cerrada.

Además de la unicidad de sesión abierta por usuario incorporada en V18, la base local conserva UX_caja_abierta_turno de V1: turno_id único donde fecha_cierre IS NULL. Por esa restricción SQL, no se pueden mantener dos filas de sesión sin cerrar para el mismo turno, aunque el servicio identifique y autorice sesiones por cajero. La apertura de una segunda sesión concurrente del mismo turno puede responder conflicto de integridad. Se documenta el límite efectivo, sin retirar índices ni afirmar simultaneidad no permitida por el esquema.

### 21.2 Cobros /caja/cobros

Lista de cuentas pendientes cobrables, buscador por Mesa+numero o nombre de cliente y filtro Todas/Mesas/Para llevar. Tres tarjetas muestran Cuentas por cobrar, Saldo pendiente y Cobrado en caja. Al seleccionar se muestra código, origen/cliente, mesero, espera, consumo con cantidades y precio histórico, pagado y saldo. Los productos ya pagados se marcan; se pueden desplegar pagos anteriores. Sin selección aparece invitación a elegir mesa/pedido; sin cuentas, vacío. Si no hay sesión propia abierta se informa y no permite confirmar cobro.

Precuenta consulta backend, abre modal y permite imprimir o volver; no registra pago ni libera mesa. El formulario normal cobra todo el saldo. «Pagar por productos» es opcional y elige cantidades enteras pendientes por línea; calcula importe seleccionado y saldo que quedará. P1/P2 de Mesero no se trasladan a un divisor automático por persona: Caja puede cobrar a distintas personas mediante productos, sin entidad pagador persistente.

Métodos: Efectivo, Yape, Plin, Tarjeta, Transferencia. Un método muestra importe fijo del objetivo. «Combinar pago» añade filas hasta cinco, cada una con método/importe; puede quitar filas. Digitales ofrecen referencia de operación opcional. La suma debe igualar objetivo; se explica falta/exceso. Efectivo muestra Recibido y Vuelto, y exige recibido suficiente. Registrar Yape/Plin/Tarjeta no ejecuta transferencia ni valida un banco.

Datos opcionales de boleta: DNI de ocho dígitos y nombre editable. El DNI usa nombreClienteDemo, lista local de cincuenta nombres y selección determinista; es simulación de autocompletado, no RENIEC. Puede corregirse manualmente o usar Consumidor final. No hay entidad Cliente, validación externa ni almacenamiento de padrón.

Cobrar deshabilita doble envío mientras procesa. Genera claveOperacion UUID y registra operación idempotente; un reintento idéntico del mismo cajero devuelve la boleta original. Reusar clave con otros datos/usuario se rechaza. Backend bloquea usuario y atención, comprueba sesión/turno, saldo actual, productos no pagados, suma de medios y efectivo. Un consumo en BORRADOR o preparación pendiente impide cobrar aunque estuviera visible previamente.

Tras éxito muestra «Cobro registrado», boleta, saldo restante o cuenta pagada, imprimir y enlace a Comprobantes. Un parcial conserva Atención y mesa; el último cobro cierra Atención y libera mesa en la misma transacción. Si cocina/mesero agregaron productos o otro cajero pagó entretanto, el servicio puede rechazar el saldo/desfase y la UI recarga.

### 21.3 Comprobantes /caja/comprobantes

Tabla de boletas del contexto cargado, más recientes primero: número/fecha/hora, mesa o pedido/código, cliente/DNI, total y acciones Ver/Imprimir. Busca número, cliente, documento, mesa o código de cuenta; no filtro de fechas histórico general ni anulación. Ver abre snapshot; imprimir abre documento de impresión del navegador. La impresión depende de navegador/impresora, no de integración fiscal o spooler propio.

Cada cobro emite boleta simulada B001-correlativo; el parcial incluye solo cantidades pagadas en esa operación y el final solo lo restante. Conserva JSON del consumo, precios, comprador, cajero, medios, recibido/vuelto e impuesto; renombrar Producto luego no altera reimpresión. Se calcula base incluida a partir de tasa configurable, no se suma impuesto dos veces. No inventa RUC, dirección fiscal, autorización ni QR SUNAT. No hay factura real, devolución ni corrección/anulación implementada.

### 21.4 Estructura financiera

CajaSesion agrupa cobros y movimientos de un cajero/turno. CajaCobro es operación idempotente con importe, recibido, vuelto, clave y huella. CajaPago representa cada medio de esa operación; una cuenta puede tener muchos cobros y pagos. CajaPagoDetalle aplica monto de cada pago a un pedido_detalle; el campo producto_id del DTO de selección se refiere al ID de la línea de pedido, no al catálogo. La distribución entre medios es monetaria: no inventa fracciones físicas de un plato. Comprobante se relaciona con cobro, atención, usuario y primer pago y guarda snapshot.

Consumo de cuenta = suma de líneas raíz activas de envíos no cancelados, cantidad × precio histórico. Pagado = suma de pagos CONFIRMADO. Saldo = consumo − pagado. La selección acepta todo saldo o importe de unidades completas elegidas, no un adelanto arbitrario. No supera cantidades disponibles ni saldo. Una cuenta se considera saldada cuando la operación cubre exactamente el saldo vigente. Pago final llama cerrarPorPago, guarda fecha_fin y libera mesa.

Sesión ajena no puede operarse ni por entrar como Admin a Caja: ese Admin tiene su propia sesión. Supervisor monitorea sesiones y Admin consulta histórico financiero; no sustituyen al cajero de otra identidad. TurnoService bloquea finalizar con cualquier caja abierta. Los eventos financieros usan la misma invalidación PEDIDOS_ACTUALIZADOS.

## 22. Inventario completo de SQL Server

Consulta de metadatos del servidor local: **37 tablas dbo, 282 columnas, 66 FK, 59 CHECK y dos secuencias**. Son 35 tablas de aplicación y dos técnicas (Flyway/diagramas). Se listan también columnas sin control visible: su existencia no prueba una función de interfaz. Los nombres y expresiones siguientes proceden de sys.tables, sys.columns, sys.foreign_keys, sys.indexes y sys.check_constraints; se contrastaron con V1–V20.

En cada ficha, las referencias indican cardinalidad N→1 desde la fila hacia su FK; una FK nullable admite ausencia. Las PK únicas de empleado/horario/asistencia y los índices filtrados precisan las excepciones. Todos los índices se listan, incluidos los no únicos relevantes y los de soporte; no se incluyen los valores almacenados.

### 22.1. dbo.atenciones

**Uso:** M06/M07/M09/M12. Servicio de mesa o para llevar; raíz de pedidos y cierre por cobro. Ocupación histórica desde inicio/fin.

**PK:** `atencion_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `atencion_id` | `int` | No | IDENTITY |
| `mesa_id` | `int` | Sí | — |
| `turno_id` | `int` | No | — |
| `mesero_id` | `int` | No | — |
| `tipo_atencion` | `nvarchar(20)` | No | — |
| `fecha_inicio` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `fecha_fin` | `datetime2(0)` | Sí | — |
| `estado` | `nvarchar(30)` | No | default `(N'ABIERTA')` |
| `nombre_cliente` | `nvarchar(120)` | Sí | — |
| `cantidad_comensales` | `int` | Sí | — |
| `zona_despacho_id` | `int` | Sí | — |

**Relaciones FK:**

- `FK_atenciones_mesa`: `mesa_id` → `dbo.mesas.mesa_id`; al eliminar: NO_ACTION.
- `FK_atenciones_mesero`: `mesero_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_atenciones_turno`: `turno_id` → `dbo.turnos.turno_id`; al eliminar: NO_ACTION.
- `FK_atenciones_zona_despacho`: `zona_despacho_id` → `dbo.zonas.zona_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_atenciones_turno`: Índice, (`turno_id`).
- `PK__atencion__127183AC2243658A`: PK única, (`atencion_id`).
- `UX_atencion_abierta_mesa`: Único, (`mesa_id`); filtro `([mesa_id] IS NOT NULL AND [fecha_fin] IS NULL)`.

**CHECK:**

- `CK_atenciones_comensales`: `([cantidad_comensales] IS NULL OR [cantidad_comensales]>=(1))`.
- `CK_atenciones_estado`: `([estado]=N'CERRADA' OR [estado]=N'PENDIENTE_PAGO' OR [estado]=N'ABIERTA')`.
- `CK_atenciones_fechas`: `([fecha_fin] IS NULL OR [fecha_fin]>=[fecha_inicio])`.
- `CK_atenciones_mesa`: `([tipo_atencion]=N'MESA' AND [mesa_id] IS NOT NULL OR [tipo_atencion]=N'PARA_LLEVAR' AND [mesa_id] IS NULL)`.
- `CK_atenciones_tipo`: `([tipo_atencion]=N'PARA_LLEVAR' OR [tipo_atencion]=N'MESA')`.

### 22.2. dbo.auth_desafios_mfa

**Uso:** M01. Desafíos de segundo factor, hashes, vencimiento, intentos y consumo. Se opera por JDBC, no entidad JPA.

**PK:** `desafio_hash`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `desafio_hash` | `char(64)` | No | — |
| `usuario_id` | `int` | No | — |
| `version_mfa` | `int` | No | — |
| `password_huella` | `char(64)` | No | — |
| `configuracion` | `bit` | No | — |
| `expira_en` | `datetime2(0)` | No | — |
| `intentos` | `int` | No | default `((0))` |
| `consumido` | `bit` | No | default `((0))` |

**Relaciones FK:**

- `FK__auth_desa__usuar__184C96B4`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_desafio_mfa_usuario`: Índice, (`usuario_id`, `expira_en`).
- `PK__auth_des__0A272306533B6403`: PK única, (`desafio_hash`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.3. dbo.caja_cobros

**Uso:** M09/M10. Operación de cobro idempotente; recibido/vuelto, huella, usuario y sesión.

**PK:** `cobro_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `cobro_id` | `int` | No | IDENTITY |
| `atencion_id` | `int` | No | — |
| `caja_sesion_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `clave_operacion` | `nvarchar(36)` | No | — |
| `huella` | `nvarchar(64)` | No | — |
| `monto` | `decimal(12,2)` | No | — |
| `efectivo_recibido` | `decimal(12,2)` | No | — |
| `vuelto` | `decimal(12,2)` | No | — |
| `fecha_cobro` | `datetime2(0)` | No | default `(sysutcdatetime())` |

**Relaciones FK:**

- `FK__caja_cobr__atenc__0169315C`: `atencion_id` → `dbo.atenciones.atencion_id`; al eliminar: NO_ACTION.
- `FK__caja_cobr__caja___025D5595`: `caja_sesion_id` → `dbo.caja_sesiones.caja_sesion_id`; al eliminar: NO_ACTION.
- `FK__caja_cobr__usuar__035179CE`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_cobro_atencion`: Índice, (`atencion_id`).
- `PK__caja_cob__5EF961106EB74F28`: PK única, (`cobro_id`).
- `UQ_cobro_clave`: Único, (`clave_operacion`).

**CHECK:**

- `CK__caja_cobr__efect__0539C240`: `([efectivo_recibido]>=(0))`.
- `CK__caja_cobr__monto__04459E07`: `([monto]>(0))`.
- `CK__caja_cobr__vuelt__062DE679`: `([vuelto]>=(0))`.

### 22.4. dbo.caja_movimientos

**Uso:** M10. Ingresos y egresos físicos de sesión, con motivo, actor y fecha.

**PK:** `movimiento_caja_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `movimiento_caja_id` | `int` | No | IDENTITY |
| `caja_sesion_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `tipo` | `nvarchar(20)` | No | — |
| `monto` | `decimal(12,2)` | No | — |
| `motivo` | `nvarchar(300)` | No | — |
| `fecha_movimiento` | `datetime2(0)` | No | default `(sysutcdatetime())` |

**Relaciones FK:**

- `FK_movimiento_caja_sesion`: `caja_sesion_id` → `dbo.caja_sesiones.caja_sesion_id`; al eliminar: NO_ACTION.
- `FK_movimiento_caja_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__caja_mov__99AAB00419577E61`: PK única, (`movimiento_caja_id`).

**CHECK:**

- `CK_movimiento_caja_monto`: `([monto]>(0))`.
- `CK_movimiento_caja_tipo`: `([tipo]=N'EGRESO' OR [tipo]=N'INGRESO')`.

### 22.5. dbo.caja_sesiones

**Uso:** M09/M10/M12. Apertura y cierre por cajero y turno, fondo y arqueo persistido.

**PK:** `caja_sesion_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `caja_sesion_id` | `int` | No | IDENTITY |
| `turno_id` | `int` | No | — |
| `usuario_apertura_id` | `int` | No | — |
| `usuario_cierre_id` | `int` | Sí | — |
| `fecha_apertura` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `fecha_cierre` | `datetime2(0)` | Sí | — |
| `monto_inicial` | `decimal(12,2)` | No | default `((0))` |
| `efectivo_esperado` | `decimal(12,2)` | Sí | — |
| `efectivo_real` | `decimal(12,2)` | Sí | — |
| `diferencia` | `decimal(13,2)` | Sí | Calculada: efectivo_real − efectivo_esperado; nula si falta algún valor |
| `observacion_cierre` | `nvarchar(500)` | Sí | — |
| `estado` | `nvarchar(20)` | No | default `(N'ABIERTA')` |

**Relaciones FK:**

- `FK_caja_turno`: `turno_id` → `dbo.turnos.turno_id`; al eliminar: NO_ACTION.
- `FK_caja_usuario_apertura`: `usuario_apertura_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_caja_usuario_cierre`: `usuario_cierre_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__caja_ses__7F612F7CB42D2868`: PK única, (`caja_sesion_id`).
- `UX_caja_abierta_turno`: Único, (`turno_id`); filtro `([fecha_cierre] IS NULL)`.
- `UX_caja_usuario_abierta`: Único, (`usuario_apertura_id`); filtro `([estado]=N'ABIERTA')`.

**CHECK:**

- `CK_caja_estado`: `([estado]=N'CERRADA' OR [estado]=N'ABIERTA')`.
- `CK_caja_fechas`: `([fecha_cierre] IS NULL OR [fecha_cierre]>=[fecha_apertura])`.
- `CK_caja_monto`: `([monto_inicial]>=(0))`.

### 22.6. dbo.cargos

**Uso:** M01. Catálogo de funciones laborales del empleado; no concede permisos.

**PK:** `cargo_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `cargo_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(50)` | No | — |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__cargos__982828C4FBEE2212`: PK única, (`cargo_id`).
- `UQ_cargos_nombre`: Único, (`nombre`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.7. dbo.carta_detalle

**Uso:** M05/M07. Oferta de un producto en una sección de carta, precio opcional y disponibilidad.

**PK:** `carta_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `carta_detalle_id` | `int` | No | IDENTITY |
| `carta_id` | `int` | No | — |
| `producto_id` | `int` | No | — |
| `estado_producto` | `nvarchar(20)` | No | default `(N'DISPONIBLE')` |
| `seccion` | `nvarchar(40)` | No | — |
| `precio_dia` | `decimal(12,2)` | Sí | — |

**Relaciones FK:**

- `FK_carta_detalle_carta`: `carta_id` → `dbo.cartas.carta_id`; al eliminar: NO_ACTION.
- `FK_carta_detalle_producto`: `producto_id` → `dbo.productos.producto_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__carta_de__7947079FC7742C31`: PK única, (`carta_detalle_id`).
- `UQ_carta_producto_seccion`: Único, (`carta_id`, `producto_id`, `seccion`).

**CHECK:**

- `CK_carta_detalle_estado`: `([estado_producto]=N'AGOTADO' OR [estado_producto]=N'DISPONIBLE')`.
- `CK_carta_detalle_precio_dia`: `([precio_dia] IS NULL OR [precio_dia]>=(0))`.
- `CK_carta_detalle_seccion`: `([seccion]=N'COMBO' OR [seccion]=N'EXTRA' OR [seccion]=N'CHIFA' OR [seccion]=N'BRASA' OR [seccion]=N'OTRO' OR [seccion]=N'POSTRE' OR [seccion]=N'BEBIDA' OR [seccion]=N'A_LA_CARTA' OR [seccion]=N'MENU_EJECUTIVO' OR [seccion]=N'MENU_CRIOLLO_SEGUNDO' OR [seccion]=N'MENU_CRIOLLO_ENTRADA' OR [seccion]=N'MENU_CRIOLLO')`.

### 22.8. dbo.cartas

**Uso:** M05. Carta nombrada por ámbito, fecha/estado y bandera vigente; vínculo a turno opcional.

**PK:** `carta_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `carta_id` | `int` | No | IDENTITY |
| `turno_id` | `int` | Sí | — |
| `fecha` | `date` | No | default `(CONVERT([date],sysutcdatetime()))` |
| `estado` | `nvarchar(20)` | No | default `(N'ACTIVA')` |
| `nombre` | `nvarchar(120)` | No | — |
| `ambito` | `nvarchar(20)` | No | — |
| `vigente` | `bit` | No | default `((0))` |

**Relaciones FK:**

- `FK_cartas_turno`: `turno_id` → `dbo.turnos.turno_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__cartas__D8704F7B84B9D1F0`: PK única, (`carta_id`).
- `UX_cartas_ambito_nombre`: Único, (`ambito`, `nombre`).
- `UX_cartas_ambito_vigente`: Único, (`ambito`); filtro `([vigente]=(1))`.
- `UX_cartas_turno`: Único, (`turno_id`); filtro `([turno_id] IS NOT NULL)`.

**CHECK:**

- `CK_cartas_ambito`: `([ambito]=N'POLLERIA' OR [ambito]=N'RESTAURANTE')`.
- `CK_cartas_estado`: `([estado]=N'CERRADA' OR [estado]=N'ACTIVA')`.

### 22.9. dbo.compra_detalle

**Uso:** M03/M04. Insumo solicitado, cantidad comprada/recibida y costo; subtotal calculado en SQL.

**PK:** `compra_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `compra_detalle_id` | `int` | No | IDENTITY |
| `compra_id` | `int` | No | — |
| `insumo_id` | `int` | No | — |
| `cantidad_comprada` | `decimal(18,3)` | No | — |
| `cantidad_recibida` | `decimal(18,3)` | No | default `((0))` |
| `costo_unitario` | `decimal(18,4)` | No | — |
| `subtotal` | `decimal(37,7)` | Sí | calculada: cantidad_comprada × costo_unitario, PERSISTED |

**Relaciones FK:**

- `FK_compra_detalle_compra`: `compra_id` → `dbo.compras.compra_id`; al eliminar: NO_ACTION.
- `FK_compra_detalle_insumo`: `insumo_id` → `dbo.insumos.insumo_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__compra_d__A3B14D35A9425863`: PK única, (`compra_detalle_id`).
- `UQ_compra_detalle`: Único, (`compra_id`, `insumo_id`).

**CHECK:**

- `CK_compra_detalle_cantidad`: `([cantidad_comprada]>(0))`.
- `CK_compra_detalle_costo`: `([costo_unitario]>=(0))`.
- `CK_compra_detalle_recibida`: `([cantidad_recibida]>=(0))`.
- `CK_compra_detalle_recibida_max`: `([cantidad_recibida]<=[cantidad_comprada])`.

### 22.10. dbo.compras

**Uso:** M03. Compra con código, proveedor, registrador, fechas y estado de recepción/cancelación.

**PK:** `compra_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `compra_id` | `int` | No | IDENTITY |
| `proveedor_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `fecha_compra` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `fecha_recepcion` | `datetime2(0)` | Sí | — |
| `estado` | `nvarchar(30)` | No | default `(N'PENDIENTE')` |
| `observacion` | `nvarchar(500)` | Sí | — |
| `codigo` | `nvarchar(20)` | No | — |

**Relaciones FK:**

- `FK_compras_proveedor`: `proveedor_id` → `dbo.proveedores.proveedor_id`; al eliminar: NO_ACTION.
- `FK_compras_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_compras_estado`: Índice, (`estado`, `fecha_compra`).
- `PK__compras__7B94793CD57641D4`: PK única, (`compra_id`).
- `UX_compras_codigo`: Único, (`codigo`).

**CHECK:**

- `CK_compras_estado`: `([estado]=N'CANCELADA' OR [estado]=N'RECIBIDA' OR [estado]=N'PARCIAL' OR [estado]=N'PENDIENTE')`.

### 22.11. dbo.comprobantes

**Uso:** M10/M11. Boleta simulada y snapshot JSON de un cobro; el esquema admite otros tipos sin flujo de emisión actual.

**PK:** `comprobante_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `comprobante_id` | `int` | No | IDENTITY |
| `atencion_id` | `int` | No | — |
| `pago_id` | `int` | Sí | — |
| `emitido_por_usuario_id` | `int` | No | — |
| `tipo` | `nvarchar(20)` | No | — |
| `serie` | `nvarchar(10)` | No | — |
| `numero` | `int` | No | — |
| `fecha_emision` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `total` | `decimal(12,2)` | No | — |
| `tipo_documento_cliente` | `nvarchar(20)` | Sí | — |
| `numero_documento_cliente` | `nvarchar(20)` | Sí | — |
| `nombre_cliente` | `nvarchar(150)` | Sí | — |
| `direccion_cliente` | `nvarchar(250)` | Sí | — |
| `cobro_id` | `int` | Sí | — |
| `contenido_json` | `nvarchar(max)` | Sí | — |

**Relaciones FK:**

- `FK__comproban__cobro__090A5324`: `cobro_id` → `dbo.caja_cobros.cobro_id`; al eliminar: NO_ACTION.
- `FK_comprobante_atencion`: `atencion_id` → `dbo.atenciones.atencion_id`; al eliminar: NO_ACTION.
- `FK_comprobante_pago`: `pago_id` → `dbo.pagos.pago_id`; al eliminar: NO_ACTION.
- `FK_comprobante_usuario`: `emitido_por_usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__comproba__F0206326645521F0`: PK única, (`comprobante_id`).
- `UQ_comprobante`: Único, (`tipo`, `serie`, `numero`).
- `UX_comprobante_cobro`: Único, (`cobro_id`); filtro `([cobro_id] IS NOT NULL)`.

**CHECK:**

- `CK_comprobante_numero`: `([numero]>(0))`.
- `CK_comprobante_tipo`: `([tipo]=N'FACTURA' OR [tipo]=N'BOLETA' OR [tipo]=N'TICKET')`.
- `CK_comprobante_total`: `([total]>=(0))`.

### 22.12. dbo.empleados

**Uso:** M01. Identidad laboral, cargo, contacto y estado/archivo; no implica una cuenta.

**PK:** `empleado_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `empleado_id` | `int` | No | IDENTITY |
| `cargo_id` | `int` | No | — |
| `nombres` | `nvarchar(80)` | No | — |
| `apellidos` | `nvarchar(80)` | No | default `(N'')` |
| `dni` | `nvarchar(8)` | Sí | — |
| `telefono` | `nvarchar(20)` | Sí | — |
| `correo_personal` | `nvarchar(120)` | Sí | — |
| `activo` | `bit` | No | default `((1))` |
| `fecha_creacion` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `archivado` | `bit` | No | default `((0))` |
| `fecha_archivado` | `datetime2(0)` | Sí | — |

**Relaciones FK:**

- `FK_empleados_cargos`: `cargo_id` → `dbo.cargos.cargo_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__empleado__6FBB65FD1C8F7D2B`: PK única, (`empleado_id`).
- `UQ_empleados_dni`: Único, (`dni`); filtro `([dni] IS NOT NULL)`.

**CHECK:**

- `CK_empleados_dni`: `([dni] IS NULL OR len([dni])=(8) AND NOT [dni] like N'%[^0-9]%')`.

### 22.13. dbo.flyway_schema_history

**Uso:** Infraestructura. Historial de las migraciones aplicadas; no es historial de acciones del negocio.

**PK:** `installed_rank`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `installed_rank` | `int` | No | — |
| `version` | `nvarchar(50)` | Sí | — |
| `description` | `nvarchar(200)` | Sí | — |
| `type` | `nvarchar(20)` | No | — |
| `script` | `nvarchar(1000)` | No | — |
| `checksum` | `int` | Sí | — |
| `installed_by` | `nvarchar(100)` | No | — |
| `installed_on` | `datetime` | No | default `(getdate())` |
| `execution_time` | `int` | No | — |
| `success` | `bit` | No | — |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `flyway_schema_history_pk`: PK única, (`installed_rank`).
- `flyway_schema_history_s_idx`: Índice, (`success`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.14. dbo.horario_operacion

**Uso:** M02. Ventanas de operación configurables por unidad, usadas por apertura automática.

**PK:** `horario_operacion_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `horario_operacion_id` | `int` | No | IDENTITY |
| `unidad_negocio_id` | `int` | No | — |
| `hora_inicio` | `time(0)` | No | — |
| `hora_fin` | `time(0)` | No | — |

**Relaciones FK:**

- `FK_horario_unidad`: `unidad_negocio_id` → `dbo.unidades_negocio.unidad_negocio_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__horario___1060B9BFF0508EF5`: PK única, (`horario_operacion_id`).
- `UQ_horario_unidad`: Único, (`unidad_negocio_id`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.15. dbo.insumos

**Uso:** M04. Existencias compartidas, unidad, mínimos y costo referencial; no producto vendible.

**PK:** `insumo_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `insumo_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(100)` | No | — |
| `unidad_medida` | `nvarchar(30)` | No | — |
| `stock_actual` | `decimal(18,3)` | No | default `((0))` |
| `stock_minimo` | `decimal(18,3)` | No | default `((0))` |
| `costo_referencial` | `decimal(18,4)` | Sí | — |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__insumos__1A526250E71D0209`: PK única, (`insumo_id`).
- `UQ_insumos_nombre`: Único, (`nombre`).

**CHECK:**

- `CK_insumos_costo`: `([costo_referencial] IS NULL OR [costo_referencial]>=(0))`.
- `CK_insumos_stock`: `([stock_actual]>=(0))`.
- `CK_insumos_stock_minimo`: `([stock_minimo]>=(0))`.

### 22.16. dbo.inventario_movimientos

**Uso:** M03/M04. Trazabilidad de stock; el flujo activo crea entradas por recepción. Otros tipos tienen soporte de modelo/esquema.

**PK:** `movimiento_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `movimiento_id` | `int` | No | IDENTITY |
| `insumo_id` | `int` | No | — |
| `unidad_negocio_id` | `int` | Sí | — |
| `turno_id` | `int` | Sí | — |
| `usuario_id` | `int` | No | — |
| `compra_detalle_id` | `int` | Sí | — |
| `pedido_detalle_id` | `int` | Sí | — |
| `tipo_movimiento` | `nvarchar(30)` | No | — |
| `cantidad` | `decimal(18,3)` | No | — |
| `stock_anterior` | `decimal(18,3)` | No | — |
| `stock_nuevo` | `decimal(18,3)` | No | — |
| `motivo` | `nvarchar(300)` | Sí | — |
| `fecha_movimiento` | `datetime2(0)` | No | default `(sysutcdatetime())` |

**Relaciones FK:**

- `FK_inventario_compra_detalle`: `compra_detalle_id` → `dbo.compra_detalle.compra_detalle_id`; al eliminar: NO_ACTION.
- `FK_inventario_insumo`: `insumo_id` → `dbo.insumos.insumo_id`; al eliminar: NO_ACTION.
- `FK_inventario_pedido_detalle`: `pedido_detalle_id` → `dbo.pedido_detalle.pedido_detalle_id`; al eliminar: NO_ACTION.
- `FK_inventario_turno`: `turno_id` → `dbo.turnos.turno_id`; al eliminar: NO_ACTION.
- `FK_inventario_unidad`: `unidad_negocio_id` → `dbo.unidades_negocio.unidad_negocio_id`; al eliminar: NO_ACTION.
- `FK_inventario_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_inventario_insumo_fecha`: Índice, (`insumo_id`, `fecha_movimiento`).
- `PK__inventar__A87EF0E5709F6742`: PK única, (`movimiento_id`).
- `UX_inventario_salida_pedido`: Único, (`pedido_detalle_id`); filtro `([tipo_movimiento]=N'SALIDA_RECETA' AND [pedido_detalle_id] IS NOT NULL)`.

**CHECK:**

- `CK_inventario_cantidad`: `([cantidad]>(0))`.
- `CK_inventario_referencia`: `([tipo_movimiento]=N'ENTRADA_COMPRA' AND [compra_detalle_id] IS NOT NULL AND [pedido_detalle_id] IS NULL OR [tipo_movimiento]=N'SALIDA_RECETA' AND [pedido_detalle_id] IS NOT NULL AND [compra_detalle_id] IS NULL OR ([tipo_movimiento]=N'AJUSTE_SALIDA' OR [tipo_movimiento]=N'AJUSTE_ENTRADA'))`.
- `CK_inventario_stock_anterior`: `([stock_anterior]>=(0))`.
- `CK_inventario_stock_nuevo`: `([stock_nuevo]>=(0))`.
- `CK_inventario_tipo`: `([tipo_movimiento]=N'AJUSTE_SALIDA' OR [tipo_movimiento]=N'AJUSTE_ENTRADA' OR [tipo_movimiento]=N'SALIDA_RECETA' OR [tipo_movimiento]=N'ENTRADA_COMPRA')`.

### 22.17. dbo.mesas

**Uso:** M06. Mesa numerada dentro de zona, activo y estado operativo.

**PK:** `mesa_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `mesa_id` | `int` | No | IDENTITY |
| `zona_id` | `int` | No | — |
| `numero` | `nvarchar(20)` | No | — |
| `estado` | `nvarchar(30)` | No | default `(N'DISPONIBLE')` |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- `FK_mesas_zona`: `zona_id` → `dbo.zonas.zona_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__mesas__03B08DD609D39BE3`: PK única, (`mesa_id`).
- `UQ_mesa_zona`: Único, (`zona_id`, `numero`).

**CHECK:**

- `CK_mesas_estado`: `([estado]=N'PENDIENTE_PAGO' OR [estado]=N'OCUPADA' OR [estado]=N'DISPONIBLE')`.

### 22.18. dbo.metodos_pago

**Uso:** M09. Catálogo de medios registrados por Caja; no pasarela bancaria.

**PK:** `metodo_pago_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `metodo_pago_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(50)` | No | — |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__metodos___DBF39997AA4ABDC9`: PK única, (`metodo_pago_id`).
- `UQ_metodos_nombre`: Único, (`nombre`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.19. dbo.pago_detalle

**Uso:** M09. Aplicación monetaria de un pago a una línea de pedido, con cantidad pagada opcional.

**PK:** `pago_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `pago_detalle_id` | `int` | No | IDENTITY |
| `pago_id` | `int` | No | — |
| `pedido_detalle_id` | `int` | No | — |
| `cantidad_pagada` | `int` | Sí | — |
| `monto_aplicado` | `decimal(12,2)` | No | — |

**Relaciones FK:**

- `FK_pago_detalle_pago`: `pago_id` → `dbo.pagos.pago_id`; al eliminar: NO_ACTION.
- `FK_pago_detalle_pedido`: `pedido_detalle_id` → `dbo.pedido_detalle.pedido_detalle_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__pago_det__FA82B22381920769`: PK única, (`pago_detalle_id`).
- `UQ_pago_producto`: Único, (`pago_id`, `pedido_detalle_id`).

**CHECK:**

- `CK_pago_detalle_cantidad`: `([cantidad_pagada] IS NULL OR [cantidad_pagada]>(0))`.
- `CK_pago_detalle_monto`: `([monto_aplicado]>(0))`.

### 22.20. dbo.pagos

**Uso:** M09/M11/M12. Parte de cobro por medio, cuenta, sesión, usuario y estado.

**PK:** `pago_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `pago_id` | `int` | No | IDENTITY |
| `atencion_id` | `int` | No | — |
| `metodo_pago_id` | `int` | No | — |
| `caja_sesion_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `monto` | `decimal(12,2)` | No | — |
| `fecha_pago` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `estado` | `nvarchar(20)` | No | default `(N'CONFIRMADO')` |
| `observacion` | `nvarchar(300)` | Sí | — |
| `cobro_id` | `int` | Sí | — |

**Relaciones FK:**

- `FK__pagos__cobro_id__08162EEB`: `cobro_id` → `dbo.caja_cobros.cobro_id`; al eliminar: NO_ACTION.
- `FK_pagos_atencion`: `atencion_id` → `dbo.atenciones.atencion_id`; al eliminar: NO_ACTION.
- `FK_pagos_caja`: `caja_sesion_id` → `dbo.caja_sesiones.caja_sesion_id`; al eliminar: NO_ACTION.
- `FK_pagos_metodo`: `metodo_pago_id` → `dbo.metodos_pago.metodo_pago_id`; al eliminar: NO_ACTION.
- `FK_pagos_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_pago_cobro`: Índice, (`cobro_id`).
- `IX_pagos_atencion`: Índice, (`atencion_id`).
- `IX_pagos_caja`: Índice, (`caja_sesion_id`).
- `PK__pagos__FFF0A58E167959BE`: PK única, (`pago_id`).

**CHECK:**

- `CK_pagos_estado`: `([estado]=N'ANULADO' OR [estado]=N'CONFIRMADO')`.
- `CK_pagos_monto`: `([monto]>(0))`.

### 22.21. dbo.pedido_detalle

**Uso:** M07/M08/M09. Consumo con producto, precio histórico, cantidad, persona, nota, estado de cocina y padre opcional.

**PK:** `pedido_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `pedido_detalle_id` | `int` | No | IDENTITY |
| `pedido_id` | `int` | No | — |
| `producto_id` | `int` | No | — |
| `cantidad` | `int` | No | — |
| `precio_unitario` | `decimal(12,2)` | No | — |
| `subtotal` | `decimal(23,2)` | Sí | — |
| `observacion` | `nvarchar(500)` | Sí | — |
| `estado_cocina` | `nvarchar(20)` | No | default `(N'PENDIENTE')` |
| `estado_item` | `nvarchar(20)` | No | default `(N'ACTIVO')` |
| `preparado_por_usuario_id` | `int` | Sí | — |
| `fecha_preparado` | `datetime2(0)` | Sí | — |
| `padre_id` | `int` | Sí | — |
| `comensal_numero` | `int` | Sí | — |

**Relaciones FK:**

- `FK_pedido_detalle_padre`: `padre_id` → `dbo.pedido_detalle.pedido_detalle_id`; al eliminar: NO_ACTION.
- `FK_pedido_detalle_pedido`: `pedido_id` → `dbo.pedidos.pedido_id`; al eliminar: NO_ACTION.
- `FK_pedido_detalle_preparado_usuario`: `preparado_por_usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_pedido_detalle_producto`: `producto_id` → `dbo.productos.producto_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_pedido_detalle_pedido`: Índice, (`pedido_id`).
- `PK__pedido_d__4A632D241829A123`: PK única, (`pedido_detalle_id`).

**CHECK:**

- `CK_pedido_detalle_cantidad`: `([cantidad]>(0))`.
- `CK_pedido_detalle_cocina`: `([estado_cocina]=N'PREPARADO' OR [estado_cocina]=N'EN_PREPARACION' OR [estado_cocina]=N'PENDIENTE')`.
- `CK_pedido_detalle_comensal`: `([comensal_numero] IS NULL OR [comensal_numero]>=(1))`.
- `CK_pedido_detalle_item`: `([estado_item]=N'CANCELADO' OR [estado_item]=N'ACTIVO')`.
- `CK_pedido_detalle_precio`: `([precio_unitario]>=(0))`.

### 22.22. dbo.pedido_historial

**Uso:** M07/M08. Eventos sobre una línea, usuario, fecha, motivo y estados/cantidades anteriores/nuevas.

**PK:** `historial_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `historial_id` | `int` | No | IDENTITY |
| `pedido_detalle_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `tipo_evento` | `nvarchar(30)` | No | — |
| `cantidad_anterior` | `int` | Sí | — |
| `cantidad_nueva` | `int` | Sí | — |
| `estado_anterior` | `nvarchar(30)` | Sí | — |
| `estado_nuevo` | `nvarchar(30)` | Sí | — |
| `detalle_cambio` | `nvarchar(500)` | Sí | — |
| `motivo` | `nvarchar(500)` | Sí | — |
| `fecha_evento` | `datetime2(0)` | No | default `(sysutcdatetime())` |

**Relaciones FK:**

- `FK_historial_detalle`: `pedido_detalle_id` → `dbo.pedido_detalle.pedido_detalle_id`; al eliminar: NO_ACTION.
- `FK_historial_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__pedido_h__68FE18EEF38DDCEA`: PK única, (`historial_id`).

**CHECK:**

- `CK_historial_tipo`: `([tipo_evento]=N'PREPARACION' OR [tipo_evento]=N'INICIO_PREPARACION' OR [tipo_evento]=N'CANCELACION' OR [tipo_evento]=N'MODIFICACION')`.

### 22.23. dbo.pedidos

**Uso:** M07/M08. Borrador o envío de una atención; fechas e iniciador de preparación.

**PK:** `pedido_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `pedido_id` | `int` | No | IDENTITY |
| `atencion_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `fecha_creacion` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `fecha_envio` | `datetime2(0)` | Sí | — |
| `estado` | `nvarchar(30)` | No | default `(N'BORRADOR')` |
| `fecha_inicio_preparacion` | `datetime2(0)` | Sí | — |
| `iniciado_por_usuario_id` | `int` | Sí | — |
| `fecha_preparado` | `datetime2(0)` | Sí | — |

**Relaciones FK:**

- `FK_pedidos_atencion`: `atencion_id` → `dbo.atenciones.atencion_id`; al eliminar: NO_ACTION.
- `FK_pedidos_iniciado_por`: `iniciado_por_usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_pedidos_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_pedidos_atencion`: Índice, (`atencion_id`).
- `PK__pedidos__CBE760761C4F6784`: PK única, (`pedido_id`).

**CHECK:**

- `CK_pedidos_estado`: `([estado]=N'CANCELADO' OR [estado]=N'CERRADO' OR [estado]=N'PREPARADO' OR [estado]=N'EN_PREPARACION' OR [estado]=N'ENVIADO_COCINA' OR [estado]=N'BORRADOR')`.

### 22.24. dbo.producto_componente

**Uso:** M05. Composición de combo: producto vendible y productos/recetas componentes con cantidad.

**PK:** `producto_componente_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `producto_componente_id` | `int` | No | IDENTITY |
| `producto_id` | `int` | No | — |
| `componente_producto_id` | `int` | No | — |
| `cantidad` | `decimal(18,3)` | No | — |

**Relaciones FK:**

- `FK_producto_componente_hijo`: `componente_producto_id` → `dbo.productos.producto_id`; al eliminar: NO_ACTION.
- `FK_producto_componente_padre`: `producto_id` → `dbo.productos.producto_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__producto__6ED60B371D5EDC6F`: PK única, (`producto_componente_id`).
- `UQ_producto_componente`: Único, (`producto_id`, `componente_producto_id`).

**CHECK:**

- `CK_producto_componente_cantidad`: `([cantidad]>(0))`.
- `CK_producto_componente_distinto`: `([producto_id]<>[componente_producto_id])`.

### 22.25. dbo.productos

**Uso:** M05/M07. Identidad vendible, categoría, ámbito, precio base, activo e imagen opcional.

**PK:** `producto_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `producto_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(120)` | No | — |
| `categoria` | `nvarchar(60)` | No | — |
| `precio` | `decimal(12,2)` | No | — |
| `ambito` | `nvarchar(20)` | No | — |
| `activo` | `bit` | No | default `((1))` |
| `imagen_clave` | `nvarchar(100)` | Sí | — |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__producto__FB5CEEEC7F3A6E6E`: PK única, (`producto_id`).
- `UQ_productos_nombre`: Único, (`nombre`).
- `UX_productos_imagen_clave`: Único, (`imagen_clave`); filtro `([imagen_clave] IS NOT NULL)`.

**CHECK:**

- `CK_productos_ambito`: `([ambito]=N'AMBOS' OR [ambito]=N'POLLERIA' OR [ambito]=N'RESTAURANTE')`.
- `CK_productos_precio`: `([precio]>=(0))`.

### 22.26. dbo.proveedores

**Uso:** M03. Proveedor con documento/contacto y activo/archivado; no usuario externo.

**PK:** `proveedor_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `proveedor_id` | `int` | No | IDENTITY |
| `nombre_razon_social` | `nvarchar(150)` | No | — |
| `documento` | `nvarchar(20)` | Sí | — |
| `telefono` | `nvarchar(20)` | Sí | — |
| `direccion` | `nvarchar(250)` | Sí | — |
| `activo` | `bit` | No | default `((1))` |
| `fecha_creacion` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `tipo_documento` | `nvarchar(3)` | Sí | — |
| `persona_contacto` | `nvarchar(120)` | Sí | — |
| `archivado` | `bit` | No | default `((0))` |
| `fecha_archivado` | `datetime2(0)` | Sí | — |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__proveedo__88BBADA4AD1775B3`: PK única, (`proveedor_id`).
- `UX_proveedores_documento`: Único, (`documento`); filtro `([documento] IS NOT NULL)`.

**CHECK:**

- `CK_proveedores_tipo_documento`: `([tipo_documento] IS NULL OR ([tipo_documento]=N'DNI' OR [tipo_documento]=N'RUC'))`.

### 22.27. dbo.recepcion_detalle

**Uso:** M03. Cantidad efectivamente recibida de una línea de compra en una recepción concreta.

**PK:** `recepcion_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `recepcion_detalle_id` | `int` | No | IDENTITY |
| `recepcion_id` | `int` | No | — |
| `compra_detalle_id` | `int` | No | — |
| `cantidad` | `decimal(18,3)` | No | — |

**Relaciones FK:**

- `FK_recepcion_detalle_compra_detalle`: `compra_detalle_id` → `dbo.compra_detalle.compra_detalle_id`; al eliminar: NO_ACTION.
- `FK_recepcion_detalle_recepcion`: `recepcion_id` → `dbo.recepciones.recepcion_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__recepcio__DA7653D0950C9CB9`: PK única, (`recepcion_detalle_id`).
- `UQ_recepcion_detalle`: Único, (`recepcion_id`, `compra_detalle_id`).

**CHECK:**

- `CK_recepcion_detalle_cantidad`: `([cantidad]>(0))`.

### 22.28. dbo.recepciones

**Uso:** M03. Cabecera de confirmación de recepción con compra, usuario y fecha.

**PK:** `recepcion_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `recepcion_id` | `int` | No | IDENTITY |
| `compra_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `fecha_recepcion` | `datetime2(0)` | No | default `(sysutcdatetime())` |

**Relaciones FK:**

- `FK_recepciones_compra`: `compra_id` → `dbo.compras.compra_id`; al eliminar: NO_ACTION.
- `FK_recepciones_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `IX_recepciones_compra`: Índice, (`compra_id`, `fecha_recepcion`).
- `PK__recepcio__219D98E07C5EE079`: PK única, (`recepcion_id`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.29. dbo.receta_detalle

**Uso:** M04/M05. Cantidad de insumo requerida por producto; no almacena imagen.

**PK:** `receta_detalle_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `receta_detalle_id` | `int` | No | IDENTITY |
| `producto_id` | `int` | No | — |
| `insumo_id` | `int` | No | — |
| `cantidad_requerida` | `decimal(18,3)` | No | — |

**Relaciones FK:**

- `FK_receta_insumo`: `insumo_id` → `dbo.insumos.insumo_id`; al eliminar: NO_ACTION.
- `FK_receta_producto`: `producto_id` → `dbo.productos.producto_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__receta_d__D6ABB184B24FB272`: PK única, (`receta_detalle_id`).
- `UQ_receta_producto_insumo`: Único, (`producto_id`, `insumo_id`).

**CHECK:**

- `CK_receta_cantidad`: `([cantidad_requerida]>(0))`.

### 22.30. dbo.roles

**Uso:** M01. Catálogo de cinco roles permanentes, activo y descripción.

**PK:** `rol_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `rol_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(50)` | No | — |
| `descripcion` | `nvarchar(200)` | Sí | — |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__roles__CF32E4438D7BFA7E`: PK única, (`rol_id`).
- `UQ_roles_nombre`: Único, (`nombre`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.31. dbo.sysdiagrams

**Uso:** Herramienta SQL Server. Soporte local de diagramas del motor/SSMS. No tiene entidad, endpoint ni pantalla funcional propia.

**PK:** `diagram_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `name` | `sysname` | No | — |
| `principal_id` | `int` | No | — |
| `diagram_id` | `int` | No | IDENTITY |
| `version` | `int` | Sí | — |
| `definition` | `varbinary(max)` | Sí | — |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__sysdiagr__C2B05B61658A34D1`: PK única, (`diagram_id`).
- `UK_principal_name`: Único, (`principal_id`, `name`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.32. dbo.turno_asistencia

**Uso:** M02/M01. Cuenta que ingresó a un turno, hora y función temporal opcional.

**PK:** `turno_asistencia_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `turno_asistencia_id` | `int` | No | IDENTITY |
| `turno_id` | `int` | No | — |
| `usuario_id` | `int` | No | — |
| `hora_ingreso` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `funcion_temporal` | `nvarchar(20)` | Sí | — |

**Relaciones FK:**

- `FK_turno_asistencia_turno`: `turno_id` → `dbo.turnos.turno_id`; al eliminar: NO_ACTION.
- `FK_turno_asistencia_usuario`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__turno_as__0E2893A6364E7461`: PK única, (`turno_asistencia_id`).
- `UQ_turno_asistencia_persona`: Único, (`turno_id`, `usuario_id`).

**CHECK:**

- `CK_turno_asistencia_funcion`: `([funcion_temporal] IS NULL OR ([funcion_temporal]=N'SUPERVISOR' OR [funcion_temporal]=N'CAJA' OR [funcion_temporal]=N'COCINA' OR [funcion_temporal]=N'MESERO'))`.

### 22.33. dbo.turnos

**Uso:** M02. Unidad operativa abierta/en cierre/cerrada y responsables/fechas.

**PK:** `turno_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `turno_id` | `int` | No | IDENTITY |
| `unidad_negocio_id` | `int` | No | — |
| `usuario_apertura_id` | `int` | Sí | — |
| `usuario_cierre_id` | `int` | Sí | — |
| `fecha_apertura` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `fecha_cierre` | `datetime2(0)` | Sí | — |
| `estado` | `nvarchar(20)` | No | default `(N'ABIERTO')` |

**Relaciones FK:**

- `FK_turnos_unidad`: `unidad_negocio_id` → `dbo.unidades_negocio.unidad_negocio_id`; al eliminar: NO_ACTION.
- `FK_turnos_usuario_apertura`: `usuario_apertura_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_turnos_usuario_cierre`: `usuario_cierre_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__turnos__8E611ADFF3AA36E8`: PK única, (`turno_id`).
- `UX_turno_abierto_unidad`: Único, (`unidad_negocio_id`); filtro `([fecha_cierre] IS NULL)`.
- `UX_turnos_unidad_abierto`: Único, (`unidad_negocio_id`); filtro `([estado] IN (N'ABIERTO', N'EN_CIERRE'))`.

**CHECK:**

- `CK_turnos_estado`: `([estado]=N'CERRADO' OR [estado]=N'EN_CIERRE' OR [estado]=N'ABIERTO')`.
- `CK_turnos_fechas`: `([fecha_cierre] IS NULL OR [fecha_cierre]>=[fecha_apertura])`.

### 22.34. dbo.unidades_negocio

**Uso:** M02. Restaurante y Pollería, referenciados por operaciones de cada turno.

**PK:** `unidad_negocio_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `unidad_negocio_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(50)` | No | — |
| `activo` | `bit` | No | default `((1))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__unidades__9AFBF6DECB198609`: PK única, (`unidad_negocio_id`).
- `UQ_unidades_nombre`: Único, (`nombre`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.35. dbo.usuario_mfa_recuperacion

**Uso:** M01. Hashes de códigos de recuperación por usuario y marca de uso; JDBC, sin entidad JPA.

**PK:** `usuario_id`, `codigo_hash`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `usuario_id` | `int` | No | — |
| `codigo_hash` | `char(64)` | No | — |
| `usado_en` | `datetime2(0)` | Sí | — |

**Relaciones FK:**

- `FK__usuario_m__usuar__1D114BD1`: `usuario_id` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__usuario___28BFC4DE39EA0651`: PK única, (`usuario_id`, `codigo_hash`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.36. dbo.usuarios

**Uso:** M01. Cuenta, empleado, rol, BCrypt, estados, último acceso y configuración/seguridad MFA.

**PK:** `usuario_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `usuario_id` | `int` | No | IDENTITY |
| `rol_id` | `int` | No | — |
| `nombre` | `nvarchar(80)` | No | — |
| `apellido` | `nvarchar(80)` | Sí | — |
| `username` | `nvarchar(60)` | No | — |
| `password_hash` | `nvarchar(255)` | No | — |
| `activo` | `bit` | No | default `((1))` |
| `fecha_creacion` | `datetime2(0)` | No | default `(sysutcdatetime())` |
| `empleado_id` | `int` | No | — |
| `archivado` | `bit` | No | default `((0))` |
| `fecha_ultimo_acceso` | `datetime2(0)` | Sí | — |
| `fecha_archivado` | `datetime2(0)` | Sí | — |
| `mfa_activo` | `bit` | No | default `((0))` |
| `mfa_secreto_cifrado` | `nvarchar(512)` | Sí | — |
| `mfa_ultimo_paso` | `bigint` | No | default `((-1))` |
| `mfa_version` | `int` | No | default `((0))` |
| `mfa_fallos` | `int` | No | default `((0))` |
| `mfa_bloqueado_hasta` | `datetime2(0)` | Sí | — |
| `mfa_restablecido_en` | `datetime2(0)` | Sí | — |
| `mfa_restablecido_por` | `int` | Sí | — |

**Relaciones FK:**

- `FK__usuarios__mfa_re__15702A09`: `mfa_restablecido_por` → `dbo.usuarios.usuario_id`; al eliminar: NO_ACTION.
- `FK_usuarios_empleados`: `empleado_id` → `dbo.empleados.empleado_id`; al eliminar: NO_ACTION.
- `FK_usuarios_roles`: `rol_id` → `dbo.roles.rol_id`; al eliminar: NO_ACTION.

**Índices y unicidad:**

- `PK__usuarios__2ED7D2AF7FAC6ADA`: PK única, (`usuario_id`).
- `UQ_usuarios_empleado`: Único, (`empleado_id`).
- `UQ_usuarios_username`: Único, (`username`).

**CHECK:**

- Sin CHECK propia observada; siguen vigentes nulabilidad, PK, unicidad y FK listadas.

### 22.37. dbo.zonas

**Uso:** M06/M02. Área física, mesas, cantidades de cajas/cocinas, nombre y activo.

**PK:** `zona_id`.

| Columna | Tipo SQL | Nulo | Identidad/default u observación |
| --- | --- | --- | --- |
| `zona_id` | `int` | No | IDENTITY |
| `nombre` | `nvarchar(60)` | No | — |
| `descripcion` | `nvarchar(200)` | Sí | — |
| `activo` | `bit` | No | default `((1))` |
| `cajas` | `int` | No | default `((0))` |
| `cocinas` | `int` | No | default `((0))` |

**Relaciones FK:**

- Ninguna FK declarada hacia otra tabla.

**Índices y unicidad:**

- `PK__zonas__93DCFB5FC19FD2D4`: PK única, (`zona_id`).
- `UQ_zonas_nombre`: Único, (`nombre`).

**CHECK:**

- `CK_zonas_cajas`: `([cajas]>=(0))`.
- `CK_zonas_cocinas`: `([cocinas]>=(0))`.

### 22.38. Secuencias, migraciones y relaciones de conjunto

| Secuencia | Inicio / incremento | Uso |
| --- | --- | --- |
| dbo.boleta_numero | 1 / 1 | Correlativo global de boleta simulada B001 |
| dbo.seq_compra_codigo | 1 / 1 | Número del código COMP de compras |

Las secuencias pueden dejar saltos por rollback; no son una cantidad de ventas. No existen tablas de almacenamiento de socket, notificaciones push, binarios de fotos, cliente web ni entrega web. El estado de conexiones/pases vive en memoria; el archivo de foto vive en disco y su clave en productos.

Relaciones funcionales derivadas de FK/unicidad:

- Cargo 1 → N Empleados; Empleado 1 → 0..1 Usuario (UQ_usuarios_empleado sobre empleado_id no nulo); Rol 1 → N Usuarios.
- UnidadNegocio 1 → 1 HorarioOperacion en la configuración inicial y 1 → N Turnos. Turno 1 → N Asistencias, Atenciones y SesionesCaja. Usuario 1 → N Asistencias, con una por turno.
- Zona 1 → N Mesas; Mesa 1 → N Atenciones históricas, con a lo sumo una abierta por índice filtrado. Atención tiene mesa opcional y zona_despacho opcional.
- Atención 1 → N Pedidos; Pedido 1 → N PedidoDetalle; Producto 1 → N PedidoDetalle; Detalle padre 1 → N hijos; Detalle 1 → N eventos de historial.
- Producto 1 → N RecetaDetalle y cada Insumo 1 → N RecetaDetalle; Producto combo 1 → N ProductoComponente y un Producto base puede integrar muchos combos.
- Carta 1 → N CartaDetalle; Producto 1 → N CartaDetalle. La combinación carta/producto/sección es única; la vigencia por ámbito está filtrada.
- Proveedor 1 → N Compras; Compra 1 → N CompraDetalle y 1 → N Recepciones; Recepción 1 → N RecepcionDetalle; una línea de compra puede recibirse en varias recepciones.
- Insumo 1 → N InventarioMovimiento; cada movimiento puede referenciar compra_detalle o pedido_detalle conforme a su tipo. Esas referencias no significan que todos los tipos se generen actualmente.
- SesiónCaja 1 → N Cobros/Pagos/Movimientos; Atención 1 → N Cobros/Pagos/Comprobantes; Cobro 1 → N Pagos y como máximo un Comprobante asociado por índice; Pago 1 → N PagoDetalle; PedidoDetalle 1 → N aplicaciones.
- Usuario 1 → N desafíos MFA y códigos de recuperación; usuarios.mfa_restablecido_por referencia otro usuario o el propio actor de reset.

**Migraciones observadas como aplicadas con éxito:**

| Versión | Archivo | Cambio identificado |
| --- | --- | --- |
| 1 | `V1__estructura_inicial.sql` | Estructura inicial de operación y catálogos |
| 2 | `V2__renombrar_rol_dueno_a_administrador.sql` | Renombrar rol DUEÑO a ADMINISTRADOR |
| 3 | `V3__empleados_cargos_y_vinculo_usuario.sql` | Cargos, empleados y vínculo de cuenta |
| 4 | `V4__archivado_y_ultimo_acceso.sql` | Archivado y último acceso |
| 5 | `V5__fecha_archivado.sql` | Fecha de archivado |
| 6 | `V6__cargos_ayudante_cajero_y_motorizado.sql` | Cargos de ayudante de cajero/motorizado |
| 7 | `V7__compras_recepcion_y_trazabilidad.sql` | Recepciones, movimientos y trazabilidad de compra |
| 8 | `V8__productos_cartas_componentes.sql` | Ámbitos/secciones de carta y componentes de productos |
| 9 | `V9__zonas_capacidad_y_turnos.sql` | Capacidad de zonas, horarios y estados de turnos |
| 10 | `V10__categorias_plato_especificas.sql` | Categorías específicas de platos |
| 11 | `V11__proveedores_archivado.sql` | Archivado de proveedores |
| 12 | `V12__turno_apertura_automatica_y_asistencia.sql` | Apertura automática y asistencia |
| 13 | `V13__turno_asistencia_funcion_temporal.sql` | Función temporal en asistencia |
| 14 | `V14__turno_funcion_temporal_supervisor.sql` | Función temporal Supervisor |
| 15 | `V15__atencion_cliente_comensales.sql` | Cliente textual y comensales en atención/pedido |
| 16 | `V16__cocina_en_preparacion.sql` | Inicio y responsable de preparación |
| 17 | `V17__atencion_zona_despacho.sql` | Zona de despacho para llevar |
| 18 | `V18__caja_cobros_y_boletas.sql` | Cobros, sesiones, comprobantes JSON y control de caja |
| 19 | `V19__producto_imagen.sql` | Referencia de imagen de Producto |
| 20 | `V20__usuarios_mfa_totp.sql` | TOTP, desafíos y recuperación de usuarios |


## 23. Entidades y modelos de dominio backend

Se identificaron **33 clases @Entity**. Las dos tablas MFA auxiliares se operan mediante JDBC; Flyway y sysdiagrams no son entidades de aplicación. El siguiente inventario incluye campos de dominio y relaciones; los nombres SQL exactos están en la sección anterior. Tipos Estado/Tipo/Ambito/Categoria/Unidad/Rol y booleanos se detallan en la sección 25.

### CajaCobro → dbo.caja_cobros

Operación de cobro idempotente; recibido/vuelto, huella, usuario y sesión.

- Campos y referencias: `id` (Integer), `atencion` (Atencion), `sesion` (CajaSesion), `usuario` (Usuario), `clave` (String), `huella` (String), `monto` (BigDecimal), `recibido` (BigDecimal), `vuelto` (BigDecimal), `fecha` (LocalDateTime).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaCobro.java`.

### CajaComprobante → dbo.comprobantes

Boleta simulada y snapshot JSON de un cobro; el esquema admite otros tipos sin flujo de emisión actual.

- Campos y referencias: `id` (Integer), `atencion` (Atencion), `pago` (CajaPago), `cobro` (CajaCobro), `usuario` (Usuario), `tipo` (String), `serie` (String), `numero` (int), `fecha` (LocalDateTime), `total` (BigDecimal), `tipoDocumento` (String), `documento` (String), `cliente` (String), `contenido` (String).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaComprobante.java`.

### CajaMovimiento → dbo.caja_movimientos

Ingresos y egresos físicos de sesión, con motivo, actor y fecha.

- Campos y referencias: `id` (Integer), `sesion` (CajaSesion), `usuario` (Usuario), `tipo` (String), `monto` (BigDecimal), `motivo` (String), `fecha` (LocalDateTime).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaMovimiento.java`.

### CajaPago → dbo.pagos

Parte de cobro por medio, cuenta, sesión, usuario y estado.

- Campos y referencias: `id` (Integer), `atencion` (Atencion), `metodo` (MetodoPagoCaja), `sesion` (CajaSesion), `usuario` (Usuario), `cobro` (CajaCobro), `monto` (BigDecimal), `fecha` (LocalDateTime), `estado` (String), `observacion` (String).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaPago.java`.

### CajaPagoDetalle → dbo.pago_detalle

Aplicación monetaria de un pago a una línea de pedido, con cantidad pagada opcional.

- Campos y referencias: `id` (Integer), `pago` (CajaPago), `producto` (PedidoDetalle), `cantidad` (Integer), `monto` (BigDecimal).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaPagoDetalle.java`.

### CajaSesion → dbo.caja_sesiones

Apertura y cierre por cajero y turno, fondo y arqueo persistido.

- Campos y referencias: `id` (Integer), `turno` (Turno), `usuario` (Usuario), `cerradoPor` (Usuario), `apertura` (LocalDateTime), `cierre` (LocalDateTime), `fondo` (BigDecimal), `esperado` (BigDecimal), `contado` (BigDecimal), `observacion` (String), `estado` (String).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/CajaSesion.java`.

### MetodoPagoCaja → dbo.metodos_pago

Catálogo de medios registrados por Caja; no pasarela bancaria.

- Campos y referencias: `id` (Integer), `nombre` (String), `activo` (boolean).
- Servicios: CajaService; reportes/AnaliticaService y supervision/OperacionService en lectura.
- API relacionada (prefijo /api/v1): /caja.
- Evidencia: `backend/src/main/java/com/laramadita/backend/caja/model/MetodoPagoCaja.java`.

### Compra → dbo.compras

Compra con código, proveedor, registrador, fechas y estado de recepción/cancelación.

- Campos y referencias: `id` (Integer), `codigo` (String), `proveedor` (Proveedor), `registradoPor` (Usuario), `fechaCompra` (LocalDateTime), `fechaRecepcion` (LocalDateTime), `estado` (EstadoCompra), `observacion` (String), `detalles` (List<CompraDetalle>).
- Servicios: CompraService.
- API relacionada (prefijo /api/v1): /compras.
- Evidencia: `backend/src/main/java/com/laramadita/backend/compras/model/Compra.java`.

### CompraDetalle → dbo.compra_detalle

Insumo solicitado, cantidad comprada/recibida y costo; subtotal calculado en SQL.

- Campos y referencias: `id` (Integer), `compra` (Compra), `insumo` (Insumo), `cantidadComprada` (BigDecimal), `cantidadRecibida` (BigDecimal), `costoUnitario` (BigDecimal), `subtotalPersistido` (BigDecimal).
- Servicios: CompraService.
- API relacionada (prefijo /api/v1): /compras.
- Evidencia: `backend/src/main/java/com/laramadita/backend/compras/model/CompraDetalle.java`.

### Recepcion → dbo.recepciones

Cabecera de confirmación de recepción con compra, usuario y fecha.

- Campos y referencias: `id` (Integer), `compra` (Compra), `recibidoPor` (Usuario), `fechaRecepcion` (LocalDateTime), `detalles` (List<RecepcionDetalle>).
- Servicios: CompraService.
- API relacionada (prefijo /api/v1): /compras.
- Evidencia: `backend/src/main/java/com/laramadita/backend/compras/model/Recepcion.java`.

### RecepcionDetalle → dbo.recepcion_detalle

Cantidad efectivamente recibida de una línea de compra en una recepción concreta.

- Campos y referencias: `id` (Integer), `recepcion` (Recepcion), `compraDetalle` (CompraDetalle), `cantidad` (BigDecimal).
- Servicios: CompraService.
- API relacionada (prefijo /api/v1): /compras.
- Evidencia: `backend/src/main/java/com/laramadita/backend/compras/model/RecepcionDetalle.java`.

### Cargo → dbo.cargos

Catálogo de funciones laborales del empleado; no concede permisos.

- Campos y referencias: `id` (Integer), `nombre` (String), `activo` (boolean).
- Servicios: EmpleadoService y UsuarioService.
- API relacionada (prefijo /api/v1): /empleados y /cargos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/empleados/model/Cargo.java`.

### Empleado → dbo.empleados

Identidad laboral, cargo, contacto y estado/archivo; no implica una cuenta.

- Campos y referencias: `id` (Integer), `cargo` (Cargo), `nombres` (String), `apellidos` (String), `dni` (String), `telefono` (String), `correoPersonal` (String), `activo` (boolean), `archivado` (boolean), `fechaArchivado` (LocalDateTime), `fechaCreacion` (LocalDateTime), `usuario` (Usuario).
- Servicios: EmpleadoService y UsuarioService.
- API relacionada (prefijo /api/v1): /empleados y /cargos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/empleados/model/Empleado.java`.

### Insumo → dbo.insumos

Existencias compartidas, unidad, mínimos y costo referencial; no producto vendible.

- Campos y referencias: `id` (Integer), `nombre` (String), `unidadMedida` (UnidadMedida), `stockActual` (BigDecimal), `stockMinimo` (BigDecimal), `costoReferencial` (BigDecimal), `activo` (boolean).
- Servicios: InsumoService, CompraService, RecetaService e InventarioConsultaService.
- API relacionada (prefijo /api/v1): /insumos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/insumos/model/Insumo.java`.

### InventarioMovimiento → dbo.inventario_movimientos

Trazabilidad de stock; el flujo activo crea entradas por recepción. Otros tipos tienen soporte de modelo/esquema.

- Campos y referencias: `id` (Integer), `insumo` (Insumo), `unidadNegocioId` (Integer), `turnoId` (Integer), `usuario` (Usuario), `compraDetalle` (CompraDetalle), `pedidoDetalleId` (Integer), `tipoMovimiento` (TipoMovimientoInventario), `cantidad` (BigDecimal), `stockAnterior` (BigDecimal), `stockNuevo` (BigDecimal), `motivo` (String), `fechaMovimiento` (LocalDateTime).
- Servicios: CompraService (creación de entrada) e InventarioConsultaService (lectura).
- API relacionada (prefijo /api/v1): /inventario/movimientos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/inventario/model/InventarioMovimiento.java`.

### Atencion → dbo.atenciones

Servicio de mesa o para llevar; raíz de pedidos y cierre por cobro. Ocupación histórica desde inicio/fin.

- Campos y referencias: `id` (Integer), `mesa` (Mesa), `zonaDespacho` (Zona), `turno` (Turno), `mesero` (Usuario), `tipo` (TipoAtencion), `fechaInicio` (LocalDateTime), `fechaFin` (LocalDateTime), `estado` (EstadoAtencion), `nombreCliente` (String), `cantidadComensales` (Integer), `pedidos` (List<Pedido>).
- Servicios: PedidoService, CocinaService, CajaService, TurnoService y consultas de supervisión/analítica.
- API relacionada (prefijo /api/v1): /atenciones, /pedidos y /cocina/atenciones.
- Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/model/Atencion.java`.

### Pedido → dbo.pedidos

Borrador o envío de una atención; fechas e iniciador de preparación.

- Campos y referencias: `id` (Integer), `atencion` (Atencion), `usuario` (Usuario), `fechaCreacion` (LocalDateTime), `fechaEnvio` (LocalDateTime), `fechaInicioPreparacion` (LocalDateTime), `iniciadoPorUsuarioId` (Integer), `fechaPreparado` (LocalDateTime), `estado` (EstadoPedido), `detalles` (List<PedidoDetalle>).
- Servicios: PedidoService, CocinaService, CajaService, TurnoService y consultas de supervisión/analítica.
- API relacionada (prefijo /api/v1): /atenciones, /pedidos y /cocina/atenciones.
- Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/model/Pedido.java`.

### PedidoDetalle → dbo.pedido_detalle

Consumo con producto, precio histórico, cantidad, persona, nota, estado de cocina y padre opcional.

- Campos y referencias: `id` (Integer), `pedido` (Pedido), `producto` (Producto), `cantidad` (int), `precioUnitario` (BigDecimal), `observacion` (String), `estadoCocina` (EstadoCocinaItem), `estadoItem` (EstadoItemPedido), `comensalNumero` (Integer), `padre` (PedidoDetalle), `preparadoPorUsuarioId` (Integer), `fechaPreparado` (LocalDateTime).
- Servicios: PedidoService, CocinaService, CajaService, TurnoService y consultas de supervisión/analítica.
- API relacionada (prefijo /api/v1): /atenciones, /pedidos y /cocina/atenciones.
- Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/model/PedidoDetalle.java`.

### PedidoHistorial → dbo.pedido_historial

Eventos sobre una línea, usuario, fecha, motivo y estados/cantidades anteriores/nuevas.

- Campos y referencias: `id` (Integer), `detalle` (PedidoDetalle), `usuario` (Usuario), `tipoEvento` (TipoEventoPedido), `cantidadAnterior` (Integer), `cantidadNueva` (Integer), `estadoAnterior` (String), `estadoNuevo` (String), `detalleCambio` (String), `motivo` (String), `fechaEvento` (LocalDateTime).
- Servicios: PedidoService, CocinaService, CajaService, TurnoService y consultas de supervisión/analítica.
- API relacionada (prefijo /api/v1): /atenciones, /pedidos y /cocina/atenciones.
- Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/model/PedidoHistorial.java`.

### Carta → dbo.cartas

Carta nombrada por ámbito, fecha/estado y bandera vigente; vínculo a turno opcional.

- Campos y referencias: `id` (Integer), `turnoId` (Integer), `nombre` (String), `ambito` (AmbitoCarta), `fecha` (LocalDate), `estado` (EstadoCarta), `vigente` (boolean), `detalles` (List<CartaDetalle>).
- Servicios: ProductoService, RecetaService, CartaService, CoherenciaCartaService e ImagenProductoService.
- API relacionada (prefijo /api/v1): /productos, /recetas y /cartas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/productos/model/Carta.java`.

### CartaDetalle → dbo.carta_detalle

Oferta de un producto en una sección de carta, precio opcional y disponibilidad.

- Campos y referencias: `id` (Integer), `carta` (Carta), `producto` (Producto), `seccion` (SeccionCarta), `precioDia` (BigDecimal), `estado` (EstadoProductoCarta).
- Servicios: ProductoService, RecetaService, CartaService, CoherenciaCartaService e ImagenProductoService.
- API relacionada (prefijo /api/v1): /productos, /recetas y /cartas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/productos/model/CartaDetalle.java`.

### Producto → dbo.productos

Identidad vendible, categoría, ámbito, precio base, activo e imagen opcional.

- Campos y referencias: `id` (Integer), `nombre` (String), `categoria` (CategoriaProducto), `precio` (BigDecimal), `ambito` (AmbitoProducto), `activo` (boolean), `imagenClave` (String), `receta` (Set<RecetaDetalle>), `componentes` (Set<ProductoComponente>).
- Servicios: ProductoService, RecetaService, CartaService, CoherenciaCartaService e ImagenProductoService.
- API relacionada (prefijo /api/v1): /productos, /recetas y /cartas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/productos/model/Producto.java`.

### ProductoComponente → dbo.producto_componente

Composición de combo: producto vendible y productos/recetas componentes con cantidad.

- Campos y referencias: `id` (Integer), `producto` (Producto), `componente` (Producto), `cantidad` (BigDecimal).
- Servicios: ProductoService, RecetaService, CartaService, CoherenciaCartaService e ImagenProductoService.
- API relacionada (prefijo /api/v1): /productos, /recetas y /cartas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/productos/model/ProductoComponente.java`.

### RecetaDetalle → dbo.receta_detalle

Cantidad de insumo requerida por producto; no almacena imagen.

- Campos y referencias: `id` (Integer), `producto` (Producto), `insumo` (Insumo), `cantidadRequerida` (BigDecimal).
- Servicios: ProductoService, RecetaService, CartaService, CoherenciaCartaService e ImagenProductoService.
- API relacionada (prefijo /api/v1): /productos, /recetas y /cartas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/productos/model/RecetaDetalle.java`.

### Proveedor → dbo.proveedores

Proveedor con documento/contacto y activo/archivado; no usuario externo.

- Campos y referencias: `id` (Integer), `nombreRazonSocial` (String), `tipoDocumento` (TipoDocumento), `documento` (String), `telefono` (String), `direccion` (String), `personaContacto` (String), `activo` (boolean), `archivado` (boolean), `fechaArchivado` (LocalDateTime), `fechaCreacion` (LocalDateTime).
- Servicios: ProveedorService y CompraService.
- API relacionada (prefijo /api/v1): /proveedores.
- Evidencia: `backend/src/main/java/com/laramadita/backend/proveedores/model/Proveedor.java`.

### HorarioOperacion → dbo.horario_operacion

Ventanas de operación configurables por unidad, usadas por apertura automática.

- Campos y referencias: `id` (Integer), `unidad` (UnidadNegocio), `horaInicio` (LocalTime), `horaFin` (LocalTime).
- Servicios: TurnoService y servicios operativos.
- API relacionada (prefijo /api/v1): /horarios y /turnos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/turnos/model/HorarioOperacion.java`.

### Turno → dbo.turnos

Unidad operativa abierta/en cierre/cerrada y responsables/fechas.

- Campos y referencias: `id` (Integer), `unidad` (UnidadNegocio), `usuarioApertura` (Usuario), `usuarioCierre` (Usuario), `fechaApertura` (LocalDateTime), `fechaCierre` (LocalDateTime), `estado` (EstadoTurno).
- Servicios: TurnoService y servicios operativos.
- API relacionada (prefijo /api/v1): /horarios y /turnos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/turnos/model/Turno.java`.

### TurnoAsistencia → dbo.turno_asistencia

Cuenta que ingresó a un turno, hora y función temporal opcional.

- Campos y referencias: `id` (Integer), `turno` (Turno), `usuario` (Usuario), `horaIngreso` (LocalDateTime), `funcionTemporal` (RolNombre).
- Servicios: TurnoService y servicios operativos.
- API relacionada (prefijo /api/v1): /horarios y /turnos.
- Evidencia: `backend/src/main/java/com/laramadita/backend/turnos/model/TurnoAsistencia.java`.

### UnidadNegocio → dbo.unidades_negocio

Restaurante y Pollería, referenciados por operaciones de cada turno.

- Campos y referencias: `id` (Integer), `nombre` (NombreUnidad), `activo` (boolean).
- Servicios: TurnoService y relaciones de operaciones/reportes.
- API relacionada (prefijo /api/v1): sin controlador independiente; vía turnos/analítica.
- Evidencia: `backend/src/main/java/com/laramadita/backend/unidadesnegocio/model/UnidadNegocio.java`.

### Rol → dbo.roles

Catálogo de cinco roles permanentes, activo y descripción.

- Campos y referencias: `id` (Integer), `nombre` (RolNombre), `descripcion` (String), `activo` (boolean).
- Servicios: UsuarioService, AuthService, UsuarioDetailsService, MfaService y servicios que registran actor.
- API relacionada (prefijo /api/v1): /usuarios y /auth.
- Evidencia: `backend/src/main/java/com/laramadita/backend/usuarios/model/Rol.java`.

### Usuario → dbo.usuarios

Cuenta, empleado, rol, BCrypt, estados, último acceso y configuración/seguridad MFA.

- Campos y referencias: `id` (Integer), `empleado` (Empleado), `rol` (Rol), `nombre` (String), `apellido` (String), `username` (String), `passwordHash` (String), `activo` (boolean), `archivado` (boolean), `fechaArchivado` (LocalDateTime), `fechaUltimoAcceso` (LocalDateTime), `mfaActivo` (boolean), `mfaSecretoCifrado` (String), `mfaUltimoPaso` (long), `mfaVersion` (int), `mfaFallos` (int), `mfaBloqueadoHasta` (LocalDateTime), `mfaRestablecidoEn` (LocalDateTime), `mfaRestablecidoPor` (Integer), `fechaCreacion` (LocalDateTime).
- Servicios: UsuarioService, AuthService, UsuarioDetailsService, MfaService y servicios que registran actor.
- API relacionada (prefijo /api/v1): /usuarios y /auth.
- Evidencia: `backend/src/main/java/com/laramadita/backend/usuarios/model/Usuario.java`.

### Mesa → dbo.mesas

Mesa numerada dentro de zona, activo y estado operativo.

- Campos y referencias: `id` (Integer), `zona` (Zona), `numero` (String), `estado` (EstadoMesa), `activo` (boolean).
- Servicios: ZonaService, PedidoService, CocinaService y cierre de atención.
- API relacionada (prefijo /api/v1): /zonas y /mesas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/zonas/model/Mesa.java`.

### Zona → dbo.zonas

Área física, mesas, cantidades de cajas/cocinas, nombre y activo.

- Campos y referencias: `id` (Integer), `nombre` (String), `descripcion` (String), `activo` (boolean), `cajas` (int), `cocinas` (int), `mesas` (List<Mesa>).
- Servicios: ZonaService, PedidoService, CocinaService y cierre de atención.
- API relacionada (prefijo /api/v1): /zonas y /mesas.
- Evidencia: `backend/src/main/java/com/laramadita/backend/zonas/model/Zona.java`.

No existe clase cabecera Receta, Combo ni Cliente: Receta/Combo son proyecciones/composición de Producto; nombreCliente es texto de Atención/Comprobante. AnaliticaResponse, OperacionResponse y CocinaResponse son modelos de respuesta calculados, no nuevas tablas. PasoMfaResponse, Desafio y los eventos/tickets de socket tampoco son entidades persistidas JPA.


## 24. Catálogo completo de endpoints REST

**98 combinaciones método/ruta** declaradas por controladores, incluido el controlador anidado de ConexionPedidos. /ws/pedidos es un handshake WebSocket y se documenta aparte, no se suma como operación REST. No se cuentan redirects Angular ni el endpoint técnico /error.

Las expresiones hasRole/hasAnyRole de esta tabla corresponden al rol permanente comprobado por Spring Security; se conservan para evitar atribuir permisos no declarados. Cocina/Caja resuelven además función temporal en servicio. Todos los endpoints protegidos exigen JWT posterior a MFA. En lecturas se aplican 401/403; 404 cuando no existe recurso, 409 en conflicto de unicidad/estado y 422 en regla de negocio. Jakarta Validation/cuerpo mal formado usa 400. Los errores se representan con ProblemDetail (title, status, detail; errores por campo en validación); un fallo inesperado devuelve 500 genérico. No se devuelven errores SQL completos.

Los requests se resumen con nombres de DTO/tipos/parámetros del código; las secciones funcionales y de validación explican sus campos. ID siempre pertenece al recurso indicado por la ruta. Los importes de Caja/Analítica usan céntimos en contrato; los DTO de compra/catálogo usan decimales.

### CajaController

Evidencia: `backend/src/main/java/com/laramadita/backend/caja/api/CajaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/caja` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `CajaResponse.Estado` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/caja/sesiones` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Abrir sesión propia de caja | `CajaRequest.Apertura r` | `CajaResponse.Sesion` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/caja/sesiones/{id}/cierre` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Registrar cierre de turno/sesión con sus validaciones | `Integer id, CajaRequest.Cierre r` | `CajaResponse.Sesion` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/caja/sesiones/{id}/movimientos` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Registrar ingreso/egreso de efectivo de sesión propia | `Integer id, CajaRequest.Movimiento r` | `void` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/caja/cuentas/{id}/precuenta` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Consultar consumo y saldo, sin pago | `Integer id` | `CajaResponse.Precuenta` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/caja/cuentas/{id}/cobros` | JWT; CajaService: ADMINISTRADOR/CAJA o función CAJA; sesión propia | Registrar operación idempotente, medios/aplicaciones y boleta; cerrar atención al saldar | `Integer id, CajaRequest.Cobrar r` | `CajaResponse.Boleta` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### CocinaController

Evidencia: `backend/src/main/java/com/laramadita/backend/cocina/api/CocinaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/cocina/atenciones` | JWT; CocinaService: ADMINISTRADOR/COCINA o función COCINA, responsable | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `CocinaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/cocina/atenciones/{id}/preparacion` | JWT; CocinaService: ADMINISTRADOR/COCINA o función COCINA, responsable | Iniciar turno manual o preparación según módulo | `Integer id, PreparacionRequest cuerpo` | `void` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/cocina/atenciones/{id}/detalles/{detalleId}/preparado` | JWT; CocinaService: ADMINISTRADOR/COCINA o función COCINA, responsable | Confirmar preparado individual | `Integer id, Integer detalleId` | `void` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/cocina/atenciones/{id}/listo` | JWT; CocinaService: ADMINISTRADOR/COCINA o función COCINA, responsable | Preparar restantes y confirmar todos los envíos; habilitar cobro | `Integer id` | `void` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### CompraController

Evidencia: `backend/src/main/java/com/laramadita/backend/compras/api/CompraController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/compras` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `List<CompraResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/compras/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer id` | `CompraResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/compras` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `CompraRequest request` | `ResponseEntity<CompraResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/compras/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, CompraRequest request` | `CompraResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/compras/{id}/cancelar` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Cancelar compra sin recepción | `Integer id` | `CompraResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/compras/{id}/recepciones` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Confirmar recepción parcial/total y crear entradas de stock | `Integer id, RecepcionRequest request` | `CompraResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### EmpleadoController

Evidencia: `backend/src/main/java/com/laramadita/backend/empleados/api/EmpleadoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/cargos` | JWT + hasRole('ADMINISTRADOR') | Listar cargos activos | `Sin cuerpo; identidad por JWT cuando aplica` | `List<CargoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/empleados` | JWT + hasRole('ADMINISTRADOR') | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `List<EmpleadoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/empleados/{id}` | JWT + hasRole('ADMINISTRADOR') | Consultar detalle por ID | `Integer id` | `EmpleadoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/empleados` | JWT + hasRole('ADMINISTRADOR') | Registrar y devolver recurso creado | `EmpleadoRequest request` | `ResponseEntity<EmpleadoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/empleados/{id}` | JWT + hasRole('ADMINISTRADOR') | Guardar edición validada | `Integer id, EmpleadoActualizarRequest request` | `EmpleadoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/empleados/{id}/desactivar` | JWT + hasRole('ADMINISTRADOR') | Inactivar preservando registro | `Integer id` | `EmpleadoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/empleados/{id}/archivar` | JWT + hasRole('ADMINISTRADOR') | Archivar con fecha y conservar historia | `Integer id` | `EmpleadoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/empleados/{id}/activar` | JWT + hasRole('ADMINISTRADOR') | Activar cuenta/empleado si estado lo permite | `Integer id` | `EmpleadoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### InsumoController

Evidencia: `backend/src/main/java/com/laramadita/backend/insumos/api/InsumoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/insumos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `String q, String estado` | `List<InsumoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/insumos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer id` | `InsumoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/insumos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `InsumoRequest request` | `ResponseEntity<InsumoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/insumos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, InsumoActualizarRequest request` | `InsumoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `DELETE /api/v1/insumos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Eliminar/desactivar según dependencias del recurso | `Integer id` | `ResponseEntity<InsumoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/insumos/{id}/reactivar` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Reactivar insumo inactivo | `Integer id` | `InsumoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### InventarioMovimientoController

Evidencia: `backend/src/main/java/com/laramadita/backend/inventario/api/InventarioMovimientoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/inventario/movimientos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `Integer insumoId` | `List<MovimientoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### PedidoController

Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/api/PedidoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `POST /api/v1/atenciones` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Registrar y devolver recurso creado | `AtencionRequest request` | `ResponseEntity<AtencionResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/atenciones` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Listar atenciones abiertas del turno; Mesero solo las propias | `Sin cuerpo; identidad por JWT cuando aplica` | `List<AtencionResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/atenciones/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Consultar detalle por ID | `Integer id` | `AtencionResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/atenciones/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Guardar edición validada | `Integer id, AtencionPatchRequest request` | `AtencionResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/atenciones/{id}/salida` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Cerrar solo atención sin consumo y liberar mesa cuando procede | `Integer id` | `AtencionResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/atenciones/{id}/pedidos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Crear/reusar borrador o enviar si request.enviar | `Integer id, PedidoRequest request` | `PedidoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/pedidos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Reemplazar líneas solo de borrador | `Integer id, PedidoRequest request` | `PedidoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/pedidos/{id}/envio` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Validar oferta y confirmar envío a Cocina | `Integer id` | `PedidoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/pedidos/{id}/detalles/{detalleId}/cancelacion` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Anular línea/hijos permitidos con historial | `Integer id, Integer detalleId, CancelarLineaRequest request` | `PedidoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### Pase de conexión WebSocket (controlador anidado)

Evidencia: `backend/src/main/java/com/laramadita/backend/pedidos/tiemporeal/ConexionPedidos.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `POST /api/v1/pedidos/eventos/conexion` | JWT autenticado | Emitir pase de socket de un uso y 30 segundos | `Sin cuerpo; identidad por JWT cuando aplica` | `Respuesta` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### CartaController

Evidencia: `backend/src/main/java/com/laramadita/backend/productos/api/CartaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/cartas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `String ambito` | `List<CartaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/cartas/vigente` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Consultar carta vigente del ámbito | `String ambito` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/cartas/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer id` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/cartas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `CartaRequest request` | `ResponseEntity<CartaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/cartas/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, CartaRequest request` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/cartas/{id}/vigente` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Designar carta vigente del ámbito y retirar vigencia anterior | `Integer id` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `DELETE /api/v1/cartas/{id}/detalles/{detalleId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Quitar producto/sección de esa carta | `Integer id, Integer detalleId` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/cartas/{id}/detalles/{detalleId}/estado` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Poner DISPONIBLE o AGOTADO | `Integer id, Integer detalleId, EstadoCartaDetalleRequest request` | `CartaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### ProductoController

Evidencia: `backend/src/main/java/com/laramadita/backend/productos/api/ProductoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/productos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `String ambito, boolean activos` | `List<ProductoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/productos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer id` | `ProductoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/productos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `ProductoRequest request` | `ResponseEntity<ProductoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/productos/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, ProductoRequest request` | `ProductoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/productos/{id}/activo` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Asignar activo a producto usando query valor | `Integer id, boolean valor` | `ProductoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### RecetaController

Evidencia: `backend/src/main/java/com/laramadita/backend/productos/api/RecetaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/recetas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `List<RecetaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/recetas/{productoId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer productoId` | `RecetaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/recetas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `RecetaRequest request` | `ResponseEntity<RecetaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/recetas/{productoId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer productoId, RecetaRequest request` | `RecetaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `DELETE /api/v1/recetas/{productoId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Eliminar solo composición de receta; conservar Producto | `Integer productoId` | `ResponseEntity<Void>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### ImagenProductoController

Evidencia: `backend/src/main/java/com/laramadita/backend/productos/imagenes/ImagenProductoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `PUT /api/v1/productos/{id}/imagen` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Validar, normalizar y reemplazar foto del producto | `Integer id, MultipartFile archivo` | `ImagenProductoService.Imagen` | 400 parte ausente; 401/403 escritura; 404 clave/producto; 413 peso multipart; 422 contenido/dimensiones |
| `DELETE /api/v1/productos/{id}/imagen` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Quitar referencia de foto y retirar archivo tras commit | `Integer id` | `ImagenProductoService.Imagen` | 400 parte ausente; 401/403 escritura; 404 clave/producto; 413 peso multipart; 422 contenido/dimensiones |
| `GET /api/v1/productos/imagenes/{clave}` | Público; clave válida y referenciada | Servir JPEG de clave actualmente referenciada | `String clave` | `ResponseEntity<byte[]>` | 400 parte ausente; 401/403 escritura; 404 clave/producto; 413 peso multipart; 422 contenido/dimensiones |

### ProveedorController

Evidencia: `backend/src/main/java/com/laramadita/backend/proveedores/api/ProveedorController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/proveedores` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar registros del contexto/filtro permitido | `boolean soloActivos` | `List<ProveedorResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/proveedores/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar detalle por ID | `Integer id` | `ProveedorResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/proveedores` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `ProveedorRequest request` | `ResponseEntity<ProveedorResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/proveedores/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, ProveedorRequest request` | `ProveedorResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/proveedores/{id}/activo` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Alternar activo/inactivo de proveedor | `Integer id` | `ProveedorResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/proveedores/{id}/archivar` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Archivar con fecha y conservar historia | `Integer id` | `ProveedorResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### AnaliticaController

Evidencia: `backend/src/main/java/com/laramadita/backend/reportes/api/AnaliticaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/admin/analitica` | JWT + hasRole('ADMINISTRADOR') | Consultar ventas/cohortes, recaudación, cajas, alertas y ocupaciones del rango | `LocalDate desde, LocalDate hasta, String unidad, LocalDate compararDesde, LocalDate compararHasta` | `AnaliticaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### AuthController

Evidencia: `backend/src/main/java/com/laramadita/backend/seguridad/api/AuthController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `POST /api/v1/auth/login` | Público; desafío obligatorio en verificar | Verificar contraseña y devolver desafío MFA; no JWT | `LoginRequest request` | `ResponseEntity<PasoMfaResponse>` | 400 formato; 401 credencial/código/desafío; 429 límites/bloqueo |
| `POST /api/v1/auth/mfa/verificar` | Público; desafío obligatorio en verificar | Verificar segundo factor/recuperación y emitir sesión normal | `VerificarMfaRequest request` | `ResponseEntity<LoginResponse>` | 400 formato; 401 credencial/código/desafío; 429 límites/bloqueo |
| `GET /api/v1/auth/me` | JWT autenticado | Recuperar cuenta/rol/función actual sin material secreto | `Sin cuerpo; identidad por JWT cuando aplica` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### OperacionController

Evidencia: `backend/src/main/java/com/laramadita/backend/supervision/api/OperacionController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/supervision/operacion` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar turno o monitoreo operativo actual | `Sin cuerpo; identidad por JWT cuando aplica` | `OperacionResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### TurnoController

Evidencia: `backend/src/main/java/com/laramadita/backend/turnos/api/TurnoController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/horarios` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Listar horarios base | `Sin cuerpo; identidad por JWT cuando aplica` | `List<HorarioResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/horarios/{ambito}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Modificar ventana horaria de negocio | `String ambito, HorarioRequest request` | `HorarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/turnos/actual` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO','COCINA') | Obtener turno actual; verifica apertura automática por horario | `Sin cuerpo; identidad por JWT cuando aplica` | `TurnoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/turnos/actual/personal` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar asistentes del turno actual | `Sin cuerpo; identidad por JWT cuando aplica` | `List<PersonalTurnoResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/turnos/actual/personal/{usuarioId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Cambiar función temporal de otra cuenta asistente | `Integer usuarioId, FuncionTurnoRequest request` | `PersonalTurnoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `DELETE /api/v1/turnos/actual/personal/{usuarioId}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Quitar asistencia del turno actual | `Integer usuarioId` | `void` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/turnos` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Iniciar turno manual o preparación según módulo | `TurnoRequest request` | `TurnoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/turnos/{id}/cierre` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Pasar turno a EN_CIERRE y notificar | `Integer id` | `TurnoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/turnos/{id}/impedimentos-cierre` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Consultar bloqueos para finalizar turno | `Integer id` | `PendienteCierreResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/turnos/{id}/cerrar` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar cierre de turno/sesión con sus validaciones | `Integer id` | `TurnoResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### UsuarioController

Evidencia: `backend/src/main/java/com/laramadita/backend/usuarios/api/UsuarioController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/usuarios` | JWT + hasRole('ADMINISTRADOR') | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `List<UsuarioResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/usuarios/{id}/mfa/restablecer` | JWT + hasRole('ADMINISTRADOR') | Restablecer segundo factor y exigir configuración nueva | `Integer id` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/usuarios/{id}` | JWT + hasRole('ADMINISTRADOR') | Consultar detalle por ID | `Integer id` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/usuarios` | JWT + hasRole('ADMINISTRADOR') | Registrar y devolver recurso creado | `UsuarioRequest request` | `ResponseEntity<UsuarioResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/usuarios/{id}` | JWT + hasRole('ADMINISTRADOR') | Guardar edición validada | `Integer id, UsuarioActualizarRequest request` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/usuarios/{id}/password` | JWT + hasRole('ADMINISTRADOR') | Reemplazar hash de contraseña e invalidar acceso anterior | `Integer id, PasswordRequest request` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/usuarios/{id}/desactivar` | JWT + hasRole('ADMINISTRADOR') | Inactivar preservando registro | `Integer id` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/usuarios/{id}/archivar` | JWT + hasRole('ADMINISTRADOR') | Archivar con fecha y conservar historia | `Integer id` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/usuarios/{id}/activar` | JWT + hasRole('ADMINISTRADOR') | Activar cuenta/empleado si estado lo permite | `Integer id` | `UsuarioResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### ZonaController

Evidencia: `backend/src/main/java/com/laramadita/backend/zonas/api/ZonaController.java`.

| Método y ruta | Acceso | Propósito | Entrada principal | Respuesta principal | Errores relevantes |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/zonas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Listar registros del contexto/filtro permitido | `Sin cuerpo; identidad por JWT cuando aplica` | `List<ZonaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `POST /api/v1/zonas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Registrar y devolver recurso creado | `ZonaRequest request` | `ResponseEntity<ZonaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PUT /api/v1/zonas/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Guardar edición validada | `Integer id, ZonaRequest request` | `ZonaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `PATCH /api/v1/zonas/{id}/activo` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Cambiar disponibilidad operativa del catálogo según parámetro/acción | `Integer id` | `ZonaResponse` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `DELETE /api/v1/zonas/{id}` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR') | Eliminar zona sin operación y sin referencias SQL que lo impidan | `Integer id` | `ResponseEntity<Void>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |
| `GET /api/v1/mesas` | JWT + hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO') | Consultar mesas de zonas | `Sin cuerpo; identidad por JWT cuando aplica` | `List<MesaResponse>` | 400/401/403/404/409/422 según validación, permisos, existencia y estado |

### Campos principales de las respuestas

- UsuarioResponse: ID, identidad, username, rol, activo/archivado, fechas, empleado resumido, funcionActual y mfaActivo; nunca passwordHash, secreto ni recuperación actual.
- PasoMfaResponse: estado CONFIGURAR_2FA/VERIFICAR_2FA, desafio, expiraEn, qr y claveManual solo al configurar. LoginResponse: token/tipo/expiración/usuario y códigos nuevos solo tras activar.
- AtencionResponse: ID, código, tipo, mesa/zona, mesero, inicio/estado, nombre y cantidad de comensales, primer envío y pedidos. PedidoResponse incluye detalles con precio, cantidad, nota, persona, padre, estado de ítem/cocina y marca bebida.
- CocinaResponse: unidad/turnoAbierto, zonas y tarjetas por atención con envíos/productos/estados/responsable y capacidad de operar. No transporta foto de producto.
- CajaResponse.Estado: cuentas, cobros, boletas, movimientos, sesión propia, cierres propios y turnoAbierto. Boleta contiene snapshot consumido en ese cobro. Precuenta entrega consumo, total/pagado/saldo sin persistir un pago.
- CompraResponse: cabecera/estado/fechas/proveedor/usuario, detalles de insumo con comprado, recibido, pendiente, precio y subtotal. MovimientoResponse describe trazabilidad de stock y origen.
- ProductoResponse: identidad, nombre/categoría/ámbito/precio/activo, componentes e imagenUrl. RecetaResponse incluye los insumos requeridos y foto de su Producto. CartaResponse incluye vigencia/ámbito y detalles de oferta con precio efectivo/disponibilidad/foto.
- AnaliticaResponse: ventas y anteriores con líneas/medios, cajas de rango superpuesto, totales por medio/recaudado, pendientes actuales, stockBajo, ocupaciones/anteriores y generadoEn. OperacionResponse contiene resumen diario y listas del turno.

Los POST de alta que construyen ResponseEntity.created devuelven 201 y Location; apertura de caja también 201. Las órdenes de Cocina, movimientos de caja y eliminación de asistencia/receta/zona usan 204 donde lo declara el controlador. Insumo DELETE usa 200 o 204 según baja lógica/física. Imagen DELETE devuelve referencia nula, no un borrado de Producto. No hay API de cliente web, devolución, ajuste manual de inventario, historial específico de Cocina ni CRUD independiente de medios/cargos/unidades.


## 25. Estados, enums y transiciones funcionales

Se distinguen valores persistidos de rótulos derivados. Los enums se encuentran en los paquetes model; Caja usa también cadenas de estado respaldadas por CHECK SQL. Que un valor exista no prueba una transición disponible.

| Tipo | Valores reales | Significado, transición y actor |
| --- | --- | --- |
| RolNombre | ADMINISTRADOR, SUPERVISOR, MESERO, COCINA, CAJA | Admin asigna un rol permanente a cuenta. DUEÑO ya no es valor actual |
| NombreUnidad | RESTAURANTE, POLLERIA | Catálogo; turno identifica la unidad operativa |
| EstadoTurno | ABIERTO, EN_CIERRE, CERRADO | Automático/manual abre; Supervisor/Admin prepara cierre y finaliza si no hay impedimentos |
| Función temporal | SUPERVISOR, MESERO, COCINA, CAJA o nulo | Nulo vuelve a rol permanente; SUPERVISOR solo asignable por Admin; nunca ADMINISTRADOR |
| EstadoMesa | DISPONIBLE, OCUPADA, PENDIENTE_PAGO | Atención ocupa; Cocina completa→pendiente; adicional→ocupada; pago final/salida válida→disponible |
| UsoZona | SIN_USO, HISTORIAL, OPERACION_ACTIVA | Estado de apoyo al control de zonas; el modelo backend actual deriva operación de mesas, la UI también considera historia; no selector libre |
| TipoAtencion | MESA, PARA_LLEVAR | Nace con/sin mesa; no hay tipo WEB ni DELIVERY |
| EstadoAtencion | ABIERTA, PENDIENTE_PAGO, CERRADA | Crear→ABIERTA; todos los envíos preparados→PENDIENTE_PAGO; adicional→ABIERTA; saldar/salida sin consumo→CERRADA |
| EstadoPedido | BORRADOR, ENVIADO_COCINA, EN_PREPARACION, PREPARADO, CERRADO, CANCELADO | Mesero crea/envía; Cocina inicia/completa; cancelar todas las líneas puede poner CANCELADO. CERRADO está declarado pero cerrarPorPago cierra Atención, no recorre pedidos para poner CERRADO |
| EstadoCocinaItem | PENDIENTE, EN_PREPARACION, PREPARADO | Se registra por inicio/check/terminación; no se desmarca a pendiente desde UI |
| EstadoItemPedido | ACTIVO, CANCELADO | Anulación condicionada; cancelado se conserva, no se reactiva |
| TipoEventoPedido | MODIFICACION, CANCELACION, INICIO_PREPARACION, PREPARACION | Historial de detalle; flujos activos crean cancelaciones/inicios/preparaciones; no hay editor de enviado que pruebe uso general de MODIFICACION |
| EstadoCompra | PENDIENTE, PARCIAL, RECIBIDA, CANCELADA | Alta pendiente; recepción positiva parcial/total; cancelar solo antes de recepción |
| UnidadMedida | UNIDAD, KILOGRAMO, GRAMO, LITRO, MILILITRO | Conversión dentro de peso o volumen; se guardan códigos, UI muestra nombres |
| EstadoStock | NORMAL, STOCK_BAJO, AGOTADO | Derivado de stock/minimo; no selección manual |
| FiltroEstadoInsumo | ACTIVOS, INACTIVOS, TODOS | Filtro API, no estado de stock |
| TipoMovimientoInventario | ENTRADA_COMPRA, SALIDA_RECETA, AJUSTE_ENTRADA, AJUSTE_SALIDA | API traduce a ENTRADA, CONSUMO o AJUSTE. Flujo de escritura identificado: ENTRADA_COMPRA |
| TipoDocumento proveedor | RUC, DNI | Determina longitud, sin consulta externa |
| AmbitoProducto | RESTAURANTE, POLLERIA, AMBOS | Define dónde puede ofrecerse Producto |
| AmbitoCarta | RESTAURANTE, POLLERIA | Una carta corresponde a una unidad; no cambia ámbito al editar |
| CategoriaProducto | MENU, ENTRADA, SEGUNDO, PLATO, PLATO_EJECUTIVO, PLATO_MARINO, BEBIDA, ENSALADA, POLLO_A_LA_BRASA, CHIFA, GUARNICION, COMBO, POSTRE, EXTRA, OTRO | PLATO se acepta como compatibilidad y normaliza a PLATO_EJECUTIVO; la categoría limita sección/receta y define excepción BEBIDA |
| EstadoCarta | ACTIVA, CERRADA | Declarado en modelo/SQL; UI actual opera vigencia/disponibilidad y no expone cierre de carta |
| EstadoProductoCarta | DISPONIBLE, AGOTADO | Supervisor/Admin cambia en oferta; AGOTADO bloquea nuevos pedidos |
| SeccionCarta | MENU_CRIOLLO, MENU_CRIOLLO_ENTRADA, MENU_CRIOLLO_SEGUNDO, MENU_EJECUTIVO, A_LA_CARTA, BEBIDA, POSTRE, OTRO, BRASA, CHIFA, EXTRA, COMBO | Clasifica oferta, no atención. Secciones permitidas según ámbito/categoría |
| Sesión de caja | ABIERTA, CERRADA | Abrir/cerrar sesión propia; sin reapertura de la misma fila |
| Pago | CONFIRMADO, ANULADO | Código actual crea CONFIRMADO; ANULADO está en SQL, sin endpoint de anulación |
| Tipo comprobante SQL | BOLETA, FACTURA, TICKET | Solo emisión BOLETA simulada encontrada; valores restantes no son emisión fiscal disponible |
| Movimiento de caja | INGRESO, EGRESO | UI los rotula Entrada/Salida y API Ingreso/Egreso; sesión abierta y motivo |
| Estado de persona/cuenta | activo, archivado y fechas; no enum único | Archivado implica baja y no reactivable desde flujo normal; inactivo no es archivado |
| MFA visible | Pendiente, Activo | Deriva de mfaActivo; pending puede tener secreto todavía sin activar |
| Paso MFA | CONFIGURAR_2FA, VERIFICAR_2FA | Respuesta de contraseña, no permiso definitivo |
| Estado desafío/recuperación | consumido, expiración, intentos / usado_en | Una vez usado no vuelve a aceptar; bloqueo de usuario es independiente |

Rótulos frontend: turno ACTIVO/EN CIERRE/CERRADO y excedido derivado; salón Libre/Ocupada/Esperando pedido/Por cobrar; líneas BORRADOR/EN_COCINA/EN_PREPARACION/PREPARADO/ANULADO; monitor Nuevo/En proceso/Listo; compra Pendiente/Parcial/Recibida y línea Pendiente/Parcial/Recibido; caja Cuadrada/Faltante/Sobrante se calcula después de cerrar. No son tablas adicionales ni sustituyen los enums de API.

Relación sección/categoría implementada: MENU_CRIOLLO solo MENU; entrada solo ENTRADA; segundo solo SEGUNDO; ejecutivo MENU o PLATO_EJECUTIVO; A_LA_CARTA solo PLATO_MARINO; BEBIDA solo BEBIDA; POSTRE solo POSTRE; BRASA solo POLLO_A_LA_BRASA; CHIFA solo CHIFA; COMBO solo COMBO; EXTRA admite EXTRA/GUARNICION; OTRO admite OTRO/ENSALADA. Restaurante admite criollo/ejecutivo/marino/bebida/postre/otro; Pollería brasa/chifa/bebida/extra/combo/otro. La UI actual expone un subconjunto organizado en ocho bloques.

## 26. Reglas de negocio implementadas: inventario transversal

Estas reglas se extraen de servicios/modelos y no se numeran como requisitos académicos:

- Una cuenta nueva pertenece a un empleado operativo; un empleado no tiene dos cuentas. Username y DNI/documentos de catálogos no se duplican según sus restricciones.
- Se conserva al menos un Admin activo y no se permite autoarchivado/inactivación de la identidad.
- Inactivar/archivar empleado afecta su usuario; reactivar empleado no reactiva usuario. Archivado conserva historia y no se revierte desde edición.
- Cargo no otorga rol ni acceso; la función temporal no modifica rol permanente.
- Contraseña correcta no inicia sesión definitiva; MFA debe activarse/verificarse antes de JWT y asistencia.
- Recuperación sustituye TOTP solo tras contraseña; cada código funciona una vez. Reset invalida versiones/desafíos/códigos anteriores.
- Existe como máximo un turno en curso en el flujo de servicio; la ventana horaria no provoca cierre automático.
- Preparar cierre avisa; finalizar exige cierre de cajas y resolución de pendientes de atención/cocina.
- Personal del turno deriva de logins completados, sin duplicados. No se puede cambiar la propia función ni autoexpulsarse.
- Supervisor no gestiona Admin ni asigna SUPERVISOR como temporal. Admin no es función de turno.
- Mesa no disponible o con atención abierta no admite otra atención simultánea; la atención conserva mesero/turno.
- Mesero solo modifica sus atenciones del turno; Supervisor/Admin pueden consultar más, dentro del acceso del endpoint.
- Persona y cantidad de comensales son positivas; no equivalen a clientes registrados ni cuentas separadas.
- Solo BORRADOR se puede reemplazar libremente. Enviar requiere líneas y disponibilidad en carta vigente.
- El pedido copia precio desde oferta en backend; no acepta que el navegador elija un precio distinto en LineaPedidoRequest.
- Entrada de menú se almacena como hija de precio cero; la cantidad y persona se corresponden con el padre.
- Platos enviados solo se anulan antes de preparar. Bebidas tienen excepción hasta la confirmación final de su envío.
- No se anula una línea con aplicación de pago confirmado; no se devuelve dinero desde Mesero.
- Inicio de Cocina toma responsable; otro cocinero no modifica una preparación ajena, salvo Admin.
- Los checks no terminan por sí solos el envío. Pedido terminado prepara restantes y habilita cobro cuando no queda cocina pendiente.
- Un adicional no reemplaza lo anterior; durante proceso conserva responsable y después de listo vuelve a pendiente.
- Una mesa con consumo solo se libera al saldar; salida sin consumo es excepción comprobada por backend, no por cerrar el navegador.
- Caja opera la sesión propia y el turno actual. No se cobra antes de confirmación de Cocina ni con borradores no vacíos.
- Cobrar cubre saldo completo o cantidades enteras de productos, sin superar pendientes; suma de medios igual al objetivo.
- Recibido cubre efectivo y vuelto es recibido menos efectivo aplicado; digitales no se cuentan dentro del cajón.
- La clave de cobro identifica operación/usuario/contenido; reintento no duplica pago/comprobante.
- Pagos parciales no cierran Atención; pago final, estado de Atención y liberación de mesa se confirman juntos.
- Cierre de caja conserva fondo/esperado/contado y requiere observación si hay diferencia. Movimientos requieren motivo e importe positivo; egreso no supera disponible.
- Compra no incrementa stock; recepción positiva sí y deja movimiento con cantidades anterior/nueva.
- No se reciben más unidades que las compradas pendientes; compra con recepción no se edita/cancela libremente.
- Proveedor inactivo/archivado no sirve para una nueva compra; su historia se conserva.
- Insumo con receta activa/compra pendiente no se elimina; usado históricamente se inactiva, nunca usado puede borrarse.
- Stock no se ajusta escribiendo «Stock actual» en Editar. Las conversiones solo aplican entre unidades compatibles y preservan cantidades asociadas.
- Receta usa insumos activos, positivos, sin duplicados; eliminar composición no elimina Producto.
- Combo requiere al menos dos recetas distintas y activas; no se anida ni se usa a sí mismo. El esquema de receta y componentes no descuenta stock por sí solo.
- Carta y producto deben corresponder en ámbito/sección/categoría; el precio de día puede sustituir precio base. Solo hay una vigente por ámbito.
- Una foto corresponde a Producto, es opcional y se valida/normaliza. Se reemplaza mediante clave nueva y no se almacena binario en SQL.
- Analítica distingue venta pagada cerrada, recaudación por fecha de pago y alertas actuales; los fondos/movimientos no son ventas.

Unicidades, CHECK y FK exactas están inventariadas por tabla en sección 22; los límites de formularios se detallan en sección 28. No se infiere una nueva autorización de excepción por el texto de un mensaje de error.

## 27. Inventario de búsquedas, filtros y selecciones

| Pantalla | Búsqueda / atributos reales | Filtros u orden | Inicial y combinación | Capa |
| --- | --- | --- | --- | --- |
| Admin Dashboard | Sin búsqueda textual | Periodo, Desde/Hasta personalizados, Ambos/Restaurante/Pollería | Semana/Ambos; fechas y unidad en consulta | HTTP por rango/unidad, agregados Angular |
| Admin Reportes | Sin buscador de producto o boleta | Periodo/unidad; pestañas; productos por importe/cantidad | Mes/Ambos/Productos/importe | HTTP + proyecciones locales |
| Admin Control de caja | Texto «Caja», ID, cajero, unidad | Todas/Con diferencia/Abiertas/Cerradas; periodo/unidad; ocho filas | Semana/Ambos/Todas; búsqueda AND estado | HTTP rango/unidad; lista local |
| Admin Empleados | Nombre completo o DNI | Cargo; Todos/Activos/Inactivos | Todos, sin cargo; búsqueda AND cargo AND estado | Frontend sobre GET completo |
| Admin Usuarios | Nombre de empleado o username | Rol permanente; Todos/Activos/Inactivos | Todos, sin rol; combinación AND | Frontend |
| Formulario usuario | Selector de empleado | Operativos sin cuenta; empleado fijado desde enlace | Sin elección o precargado | Frontend tras HTTP |
| Supervisor Inicio Cajas | ID/#ID, responsable, zona/unidad | Todas/Abiertas/Cerradas | Todas, búsqueda vacía | Frontend |
| Supervisor Inicio Cocina | Código, origen, mesero, nombres de productos | Todos/Nuevos/En preparación/Preparados | Todos | Frontend |
| Supervisor Inicio Mesas | Nombre/número, zona, mesero, código de pedido | Todas/Ocupadas/Libres/Por cobrar | Todas | Frontend |
| Turnos Personal | Nombre empleado o username | Función actual | Sin función seleccionada; AND texto | Frontend |
| Zonas | No hay buscador | Cards y controles de activo por zona | Todas las zonas consultadas | HTTP catálogo |
| Compras | Código, proveedor, contenido de insumos, fecha, estado textual | Vista Compras; paginación | Compras, texto vacío | Frontend |
| Recepciones | Proveedor, documento proveedor, insumos, código | Por recibir / Recibidas | Por recibir; AND texto | Frontend |
| Proveedores | Nombre, tipo/doc o documento, celular, contacto | Vista Proveedores; paginación | Todos no archivados | Frontend; API soloActivos opcional |
| Formulario compra | Selectores, sin búsqueda libre propia | Proveedores activos o actual histórico; insumos activos | Proveedor actual/primero activo según formulario | Frontend con API |
| Inventario Insumos | Nombre sin tildes/mayúsculas | ACTIVOS/INACTIVOS/TODOS | ACTIVOS; q + estado | Backend y servicio HTTP |
| Inventario Recetas | Nombre o nombre de insumo ingrediente | Vista/paginación | Texto vacío | Frontend |
| Inventario Combos | Nombre o nombre de componente | Activos COMBO con composición; paginación | Texto vacío | Frontend |
| Formulario receta | Selector de insumo | Activos, cantidad por línea, categoría/ámbito | Categoría Entrada/ámbito Restaurante al alta | Frontend + validación backend |
| Formulario combo | Selector de receta | Excluye seleccionadas en otra fila; ámbito | Pollería al alta; dos filas | Frontend |
| Movimientos de inventario | Sin buscador visible | Paginación; insumoId opcional solo API | Todos los consultados | Backend para insumoId; paginado local |
| Menús | Sin búsqueda textual | Unidad y Todos/bloque | Restaurante/Todos | HTTP catálogo por unidad + filtro local |
| Selectores de Menús | Productos por categoría y ámbito | No repetidos; combo compuesto; solo activo | Selección del bloque actual | Frontend + validación backend |
| Mesero Salón | Sin buscador textual de mesa | Zona | Guardada lr.mesero.zona o primera | Local sobre mesas HTTP |
| Mesero Pedidos | Título, código, nombre cliente, resumen productos | Todos/Mesas/Para llevar | Todos; apertura descendente | Frontend, API ya limita propiedad/turno |
| Mesero Carta | Nombre de plato | Categoría visible por ámbito/sección; selección Entrada→Segundo | Primera categoría con datos; búsqueda se limpia al cambiar | Frontend sobre carta vigente HTTP |
| Mesero Personas | Botones P1… y sumar persona | Persona destino de borrador | P1 | Selección memoria; total y detalles SQL |
| Mesero Alertas | Sin buscador/filtro | Fecha descendente; lectura individual/todas | Bandeja en memoria | Frontend |
| Cocina Monitor | Sin buscador textual | Zona; Todos/Pendientes/Para llevar/Listos | Zona guardada/primera; Todos; pendientes antiguos primero | Frontend sobre tablero autorizado |
| Caja Cobros | «Mesa numero» o nombre cliente | Todas/Mesas/Para llevar | Todas | Frontend sobre cuentas HTTP |
| Caja Comprobantes | Número boleta, cliente, DNI, mesa, código cuenta | Más recientes primero | Todas las boletas del contexto cargado | Frontend |
| Caja Mi caja | Sin buscador histórico general | Sesión propia/contexto e historial propio | Abierta propia o última pertinente | Backend y modelos locales |
| API Productos | Sin q | ambito opcional, activos true/false | activos=true | Backend |
| API Cartas | ambito requerido | Vigente por ámbito / ID / lista | Según petición | Backend |

coincideBusqueda normaliza NFD, quita marcas diacríticas, convierte a minúscula y recorta; contiene subcadena, no búsqueda por similitud ni relevancia. Algunas utilidades de Mesero conservan su normalización local equivalente. Los listados que filtran en Angular descargan la lista que ofrece su endpoint y paginan localmente; no se encontró paginación SQL general para todos los catálogos. Los filtros visuales no reemplazan el control de permisos/turno del servidor.

## 28. Validaciones por capa

F = frontend, B = backend (DTO/servicio/modelo), S = SQL. Los detalles CHECK y largos exactos SQL están en sección 22. No se afirma igualdad automática de todos los límites de UI y base.

| Entrada/condición | Validación real importante | Capa |
| --- | --- | --- |
| Login | Usuario/contraseña no vacíos; mensaje general de credenciales/inactivo | F/B |
| Alta/restablecimiento de clave | 8–72 caracteres en DTO; confirmación igual en UI; BCrypt en persistencia | F/B; S guarda hash |
| Username | 3–60 caracteres DTO, normalizado; único | F/B/S |
| Cuenta-empleado | Empleado existente, activo/no archivado, sin usuario; rol válido/activo | B/S, selección F |
| Auto-baja/último Admin | Rechazo de propia inactivación/archivado y de quitar último Admin activo | B; errores mostrados F |
| Empleado | Nombres/apellidos 2–80; DNI nuevo ocho dígitos; teléfono opcional 6–15 dígitos, DTO max20; email válido max120; cargo requerido activo | F/B/S |
| DNI al editar empleado | Conserva ausencia histórica; no puede quitar uno registrado; no duplicado | F/B/S |
| Proveedor | Razón social requerida max150; DNI8/RUC11, doc único; celular opcional9; contacto max120; no reactivar archivado | F/B/S |
| Compra | Proveedor requerido; detalles no vacíos; insumo requerido/activo/no repetido; cantidad >=0.0001 DTO y >0 SQL; costo >=0 | B/S y controles F |
| Recepción | Lista no vacía, cantidad no nula, al menos una positiva; cada línea de esa compra y no superar pendiente; estado recepcionable | B/S, propuesta/editado F |
| Insumo | Nombre requerido max100/único; unidad admitida; stocks no negativos; mínimo requerido | F/B/S |
| Cambio de unidad | kg↔g o L↔ml; conversión no deja cantidad asociada positiva en cero; stock actual no editable directamente | F/B/S |
| Eliminar insumo | Receta activa/compra pendiente bloquea; historia inactiva; nunca usado borra | B, confirmación F, FK S |
| Producto/receta | Nombre requerido max120 y único; categoría/ámbito válidos; precio no negativo; receta al menos un insumo positivo sin repetidos | F/B/S |
| Combo | Mínimo dos recetas distintas, activas, con insumos; no self ni anidación; cantidad positiva backend, entera >=1 en UI | F/B/S |
| Carta | Nombre max120, ámbito válido/inalterable, nombre único por ámbito; producto/sección compatibles; precio_dia opcional >=0; vigencia única | B/S y selección F |
| Zona | Nombre max60/único; cantidades mesas/cajas/cocinas enteras >=0; no retirar mesa ocupada ni inactivar zona en operación | F/B/S |
| Horario | Hora no vacía, formato HH:mm; soporta medianoche y ventana de 24h | F/B, tipo TIME S |
| Atención | Tipo requerido; mesa obligatoria en MESA y disponible; comensales >=1; nombre max120; atención abierta para escribir | F/B/S |
| Pedido/línea | Lista no nula, envío no vacío; cantidad entera >=1; producto en carta no agotado; nota max500; comensal>=1 si informado | F/B/S |
| Cancelación | Motivo API max500; estado activo y cancelable; padre/hijos válidos; no cobro confirmado | B/S y botón/confirmación F |
| Cocina | Turno/atención vigentes, detalle perteneciente, responsable permitido; iniciar antes de preparar; cancelado no se prepara | B, controles F |
| Dinero Caja | Enteros en céntimos; montos 0 o >0 según operación, máximo 999999999999; SQL decimal(12,2) | F/B/S |
| Cobrar | UUID requerido; 1–5 partes; medio de lista; cada importe positivo; suma exacta; recibido>=efectivo; saldo/selección completos | F/B/S |
| Productos a pagar | 1–300 selecciones si se envían; ID de detalle numérico positivo; cantidad>=1, no repetido/no superar disponible | F/B/S |
| Datos de boleta | Cliente opcional max150 API (120 en UI), DNI vacío u ocho dígitos; referencia max300 API | F/B/S |
| Movimiento Caja | Tipo Ingreso/Egreso; monto positivo; motivo requerido max300 API (200 UI); egreso<=efectivo disponible | F/B/S |
| Cierre Caja | Contado>=0; observación max500 API (300 UI), obligatoria cuando diferencia; sesión propia abierta | F/B/S |
| Archivo foto | WebP/JPG/JPEG/PNG; <=1MiB; dimensiones<=1600 por lado; nombre seguro, MIME/extensión/formato real; salida JPEG<=800 | F/B y multipart; S clave única |
| Segundo factor | Desafío de 43 caracteres Base64URL; código no vacío max64 API; TOTP6 o recuperación normalizada; expiración/fase/versiones/no reutilizar | F/B/S |
| Límites MFA | 5 intentos/desafío, 8 fallos/15min cuenta; límites contraseña/IP y cuenta activa | B; persistencia MFA S |
| Analítica | Desde/Hasta válidas, hasta>=desde, máximo366 días, unidad de tres valores; ambas fechas de comparación o ninguna | F/B |

Las validaciones DTO producen 400 con errores por campo. Reglas de negocio usan 422, conflictos 409, permisos 403 y autenticación 401. Carga multipart excesiva produce 413; límite de acceso 429. El frontend muestra mensajes y conserva formularios cuando el flujo lo permite. No se implementan validaciones RENIEC/SUNAT ni verificación del pago digital externo.

## 29. Automatizaciones implementadas

| Disparador | Acción automática real | Persistencia / responsable |
| --- | --- | --- |
| Arranque o revisión de horario cada minuto | Abre turno si ventana vigente y reglas permiten | TurnoService, turnos |
| Consulta de turno/personal o ingreso | Revisa apertura y sanea mesas residuales de turnos cerrados | TurnoService, atenciones/mesas |
| Login con segundo factor correcto | JWT, último acceso y asistencia si hay turno | SesionAutenticadaService |
| Creación inicial con tabla usuarios vacía y variables iniciales presentes | Bootstrap de Administrador según configuración | AdministradorInicial; no alta pública |
| Dar de baja empleado | Inactiva/archiva cuenta vinculada | EmpleadoService/UsuarioService, misma transacción |
| Actualizar nombres empleado | Sincroniza nombres de Usuario | EmpleadoService |
| Abrir atención | Asigna mesero/turno/hora, código visual por ID; ocupa mesa | PedidoService/Atencion |
| Editar cantidad/nota/persona del borrador | Encola guardado SQL | MeseroSalon + AtencionesService |
| Envío | Fecha de envío y estados; precio validado del catálogo; invalidación | PedidoService |
| Adicional durante preparación | Hereda responsable/estado; historial | PedidoService |
| Check individual/terminación Cocina | Fecha/usuario preparados e historial; total listo habilita cobro | CocinaService/Atencion |
| Anular toda actividad de envío | Estado CANCELADO y sincronización de atención | PedidoService/Pedido |
| Salir sin consumo válido | Cierra atención y libera mesa | PedidoService bajo bloqueo |
| Registrar compra | Código COMP- desde secuencia y fecha/actor | CompraService; sin stock |
| Confirmar recepción | Avance de compra, stock e InventarioMovimiento | CompraService, misma transacción |
| Cambio compatible de unidad de insumo | Convierte stock y cantidades históricas asociadas | InsumoService |
| Alta/ampliación de zona | Crea mesas correlativas | Zona.sincronizarMesas |
| Primera carta de ámbito | La marca vigente | CartaService |
| Pantalla Menús sin cartas | Crea carta base para esa unidad | SupervisionCarta por HTTP |
| Guardar menú Criollo/Ejecutivo | Asegura producto técnico de precio común | SupervisionCarta/ProductosService |
| Categoría incompatible con sección | Retira detalles incompatibles | CoherenciaCartaService y CartaService |
| Guardar foto | Normaliza contenido, genera clave nueva, coordina limpieza con commit/rollback | ImagenProductoService/adaptador |
| Activar MFA | Genera diez códigos de un uso, guarda hashes y consume desafío | MfaService |
| Fallos/reintentos MFA | Incrementa intentos/bloqueo; limpia desafíos vencidos al iniciar | MfaService/LimitesLogin |
| Cobrar | Distribuye por medio/línea, genera correlativo y snapshot de boleta | CajaService |
| Pago final | Cierra Atención y libera mesa | Misma transacción del cobro |
| Confirmación de cambios operativos/foto | Emite invalidación después de commit | PedidosSocket |
| Reconexión socket | Aviso inicial y nueva lectura de datos/catálogo | Backend + PedidosTiempoReal |
| Cambio de filtro de analítica | Cancela HTTP anterior y consulta el nuevo rango | crearConsultaAdmin |
| Cambio del día Lima | Actualiza rango de consulta en cliente | Revisión cada minuto en analítica |
| 401 de API protegida | Limpia sesión y redirige a login | authInterceptor |

No hay automatización de descuento de receta, ajuste por merma, predicción de compras, reposición automática, cierre de turno por hora, cobro automático Yape/Plin ni publicación web. No se inserta en el flujo la flecha «Cocina → descuenta inventario» porque CocinaService no la ejecuta.

## 30. Datos calculados frente a datos almacenados

| Dato calculado | Fuente / fórmula | Qué se conserva |
| --- | --- | --- |
| Estado stock | actual=0 agotado; actual<=mínimo bajo; resto normal | stock_actual/stock_minimo, no el rótulo |
| Pendiente de compra por línea | cantidad_comprada − cantidad_recibida | Comprado/recibido y recepciones |
| Subtotal de compra | cantidad_comprada × costo_unitario | Columna calculada PERSISTED en SQL; DTO puede recalcular |
| Total de compra | Suma subtotales | Detalles, no total general editable |
| Precio efectivo de oferta | precio_dia si no nulo; si no Producto.precio | Ambas fuentes y precio_unitario histórico en pedido |
| Total de consumo | Σ cantidad × precio histórico de activas; hijos incluidos no duplican | Detalles y estados |
| Total por comensal | Agrupación de líneas por comensal_numero | Persona de línea, sin tabla Persona |
| Saldo cuenta | Consumo activo enviado − pagos confirmados | Pagos/aplicaciones y consumo |
| Cantidad pendiente a pagar | Resto monetario por línea / precio histórico | Aplicaciones; no fracción física artificial |
| Vuelto | Recibido − parte efectivo | Se almacena en caja_cobros al confirmar |
| Efectivo esperado | Fondo + pagos efectivo + ingresos − egresos | En abierta calculado; al cerrar se persiste esperado |
| Diferencia de caja | Contado − esperado | Valores de cierre; SQL contempla la diferencia calculada |
| Base/impuesto de boleta | Base redondeada = total ×10000/(10000+tasa); impuesto=total−base | Snapshot con tasa/base/impuesto |
| Código visual atención | # + ID con mínimo tres dígitos | ID de Atención |
| Tiempos cocina/salón | Ahora − primer envío; listo puede detenerse según modelo visual | Fechas de envío/preparación, no contador que escribe cada segundo |
| Mesa esperando/por cobrar | Atención, envíos y estado operativo | Mesa/Atención con sus estados y detalles |
| Turno excedido | Hora actual vs fin del horario en contexto | Horario y apertura/cierre; no otro estado SQL |
| Función actual | Temporal de asistencia vigente o rol permanente | Rol y funcion_temporal |
| Ventas/cuentas/promedio | Cohorte de atenciones cerradas pagadas, sección 7 | Transacciones origen; sin tabla KPI |
| Hora pico | Barrido temporal por mesa/hora, sección 7 | Inicio/fin de atenciones; sin tabla aforo |
| Participación de unidad/categoría/producto | Importe del grupo / total ×100 | No se guarda porcentaje |
| Comparación porcentual | (actual−referencia)/referencia, solo con base válida | Registros de ambos rangos |
| Resultado agrupado de cierres | Suma de faltantes/sobrantes separada | Cierres individuales |
| Nombre por DNI en Caja | Índice DNI módulo lista de cincuenta nombres ficticios | Se puede guardar texto elegido en boleta; no identidad validada |

## 31. Reportes y métricas: significado de fechas y registros

Para interpretar los paneles sin mezclar medidas:

| Consulta | Momento que atribuye el dato | Registros incluidos | Excluye / no significa |
| --- | --- | --- | --- |
| Admin Ventas cobradas/Cuentas/Promedio | fecha_fin de Atención en Lima | Cerradas con consumo positivo activo y pagos confirmados suficientes | Borradores, cancelados, cierres vacíos y parciales abiertos; no utilidad |
| Admin Productos/categorías | Misma cohorte; precio_unitario de detalle | Solo raíces activas con cantidad × precio; clasificación/nombre actuales | Hija de entrada/componente contado otra vez; no costo histórico |
| Admin Horarios/Importes por día | Hora/día de cierre de cuenta | Agregación de esa cohorte | Hora exacta de llegada/pedido, aforo o cada pago parcial separado |
| Admin Hora pico | Intervalo fecha_inicio→fecha_fin de mesa | Todas las atenciones MESA que se cruzan con rango, abiertas limitadas a generadoEn | Para llevar, conteo de personas o medición física de salida |
| Admin Recaudación y medios | fecha_pago | Pagos CONFIRMADO del rango, parciales incluidos | Fondo inicial/entradas/egresos y exigencia de cierre de atención |
| Admin Sesiones | Intervalo apertura→cierre superpuesto | Sesiones activas en algún momento del rango; detalle de toda sesión | Montos recortados exclusivamente al rango |
| Admin Faltantes/Sobrantes/Cierres | fecha_cierre | Solo cierres dentro del rango; separa signos | Abiertas como diferencias definitivas; compensación de faltantes con sobrantes |
| Admin Cuentas por cobrar | Estado actual | PENDIENTE_PAGO con consumo mayor a pagado y unidad seleccionada | Estado histórico de cada fecha del filtro |
| Admin Stock bajo | Actual | Insumo activo con actual<minimo; stock compartido | Existencia histórica por negocio o receta descontada automáticamente |
| Supervisor Ventas del día | Fecha de CajaCobro dentro del día Lima | Cobros diarios, suma sin recorte por unidad actual | Cohorte cerrada de Admin ni comparación con ayer |
| Supervisor Pedidos atendidos hoy | fecha_preparado | Pedidos PREPARADO ese día | Atenciones pagadas o personas atendidas |
| Supervisor En curso | Turno vigente | Envíos pendientes/preparación con líneas activas | Una única unidad por ticket visual necesariamente |

Los importes de analítica son enteros en céntimos, calculados por JDBC parametrizado y agregados en Angular para gráficos/tabla. La API limita rango a 366 días; no hay un almacén BI externo, cubos ni tabla de agregados nocturnos. No se encontró exportación de estos reportes a Excel/PDF. La impresión de boleta/precuenta y la descarga TXT de recuperación son funciones diferentes.

No se determina ganancia neta, margen/costo real por receta vendida, merma, ticket por cliente registrado, recompra, satisfacción, número exacto de personas físicamente presentes ni pronóstico. Los ingresos de caja operativos y la suma de ventas no demuestran esas medidas.

## 32. Estado de pruebas y verificaciones

### 32.1 Backend: resultados existentes comprobados

Se leyeron 34 reportes TEST-*.xml de backend/target/surefire-reports: **298 pruebas, cero fallos, cero errores, cero omitidas**. Son resultados existentes de la validación previa, no una nueva ejecución completa durante esta tarea documental. La suma se obtuvo de los atributos tests/failures/errors/skipped de los XML, sin estimar por número de métodos.

| Grupo de pruebas | Cantidad observada | Cobertura identificada en código |
| --- | --- | --- |
| BackendApplicationTests | 1 | Inicio de contexto, SQL/Flyway/JPA configurados |
| CajaSqlServerTest | 21 | Sesión, cobros, medios/aplicaciones, parcial/final, saldo, restricciones e idempotencia contra SQL |
| CompraServiceTest | 11 | Alta/edición/cancelación/recepción y stock |
| EmpleadoServiceTest | 10 | Validaciones, estados, vínculo y bajas |
| UnidadMedidaTest + InsumoServiceTest | 26 | Factores/conversión, búsqueda, stock, eliminación híbrida |
| SupervisionInventarioSeguridadTest | 5 | Acceso de catálogo/inventario por rol |
| PedidoServiceTest + PedidoSqlServerTest | 54 | Borrador/envíos, permisos, precio, cancelación, bebidas, cocina, salida sin consumo y persistencia SQL |
| ConexionPedidosTest + PedidosSocketTest | 4 | Pase de un uso/vencimiento e invalidación por eventos |
| Cuatro suites de imágenes | 20 | Contenido real WebP/JPEG/PNG, límites, rutas, normalización, archivos, rollback/commit, DTO/API/permisos SQL |
| CategoriaProductoTest + SeccionCartaTest | 3 | Compatibilidad y categorías |
| CartaServiceTest + ProductoServiceTest + RecetaServiceTest | 32 | Oferta, secciones, vigencia, composición, duplicados y conservación |
| ProveedorServiceTest | 9 | Documento, estados y restricciones |
| JwtAuthenticationFilterTest | 6 | JWT/MFA/rol/usuario y rechazos |
| MfaSqlServerTest + TotpCriptoTest | 17 | Primer factor sin JWT, QR/TOTP, códigos incorrectos/replay, recuperación única, reset, inactivos, roles, expiración y criptografía |
| AuthServiceTest + JwtServiceTest + UsuarioDetailsServiceTest | 11 | Autenticación, emisión/claims y cuenta activa |
| DocumentoPeruTest + TextoDescriptivoTest | 8 | Formato/normalización |
| OperacionServiceTest | 2 | Consulta operativa de Supervisor |
| TurnoServiceTest | 20 | Apertura, horario, cierre, asistencia, funciones y protección propia |
| RolNombreTest + UsuarioServiceTest | 35 | Roles, cuentas, último administrador, estados y claves |
| ZonaServiceTest | 3 | Zonas y generación/configuración |

Las clases SqlServerTest y BackendApplicationTests usan el contexto real configurado con SQL Server, no una base H2 que sustituya silenciosamente ese esquema. Varias fixtures son transaccionales con rollback; las secuencias pueden avanzar. La existencia de pruebas SQL no equivale a certificación manual de cada dispositivo o impresora. No se encontraron en esta revisión pruebas backend propias de AnaliticaService dentro de src/test; los cálculos administrativos tienen pruebas frontend y resultados previos de verificación registrados en otros artefactos, sin contarlos como una suite Java que no existe.

### 32.2 Frontend: ejecución de esta revisión

Se ejecutó npm test -- --watch=false: **32 archivos y 190 pruebas aprobadas**, Vitest 5.0.3 con jsdom. El primer intento restringido falló por lectura de directorios denegada al compilador; la ejecución fuera de esa restricción completó la suite sin cambiar fuente. Resultado local: frontend/dist/inventario-tests.log.

Hay pruebas de login/configuración/verificación/recuperación, reset 2FA en Usuarios, modelos/servicios de carta e inventario, editor/preview/foto/placeholder, borrador y salida de Mesero, reglas de bebidas, agrupación de Cocina, Caja, WebSocket, normalización, paginación, comparaciones/ocupación y vistas administrativas. Los nombres de algunos archivos conservan «demo» o «maqueta»; se revisó su contenido y no se dedujo por ese nombre que el runtime utilice datos simulados de ventas. No se afirma un E2E completo en navegador real a partir de tests jsdom.

### 32.3 Build, Flyway y JPA

- Build de producción ejecutado en esta revisión: **no finaliza con éxito**, porque src/app/auth/login/login.scss pesa 12,43 kB y supera maximumError=8 kB de estilos por componente. Además informa advertencias de bundle inicial 609,80 kB frente a 600 kB y estilos de panel-layout/admin-layout. Evidencia: frontend/dist/inventario-build.log. No se aumentaron presupuestos ni se modificó SCSS.
- El backend ya disponía de resultados de compilación/contexto y suite completa. backend/target/mfa-validacion-final.log registra validación de 20 migraciones y esquema dbo en versión 20. La consulta de flyway_schema_history durante esta tarea confirma V1–V20 con success=true.
- backend/target/arranque-mfa.log registra inicio exitoso de BackendApplication a las 16:48 del 9 de noviembre, 20 migraciones validadas y esquema 20. application.properties mantiene ddl-auto=validate; el inicio del contexto muestra que esa configuración pasó en ese arranque. No se ejecutó create/update ni una migración nueva para elaborar este documento.
- No se reinició ni se modificó el backend/base para una prueba funcional nueva en esta tarea. Tampoco se reejecutó la suite SQL completa. Los artefactos target/dist son locales e ignorados; para una revisión posterior los conteos deben renovarse si cambia el código.

Herramientas locales observadas: Node v24.20.0, npm 11.19.0, OpenJDK Microsoft 21.0.12.1. No se instalaron paquetes ni se cambiaron versiones para documentar.

## 33. Responsive y dispositivos

| Panel | Prioridad visible en código | Adaptaciones existentes |
| --- | --- | --- |
| Administrador | Escritorio para lectura comparativa | Sidebar, grillas de KPI/gráficos, tablas con scroll; en tablet rail; en móvil navegación inferior, cards/filas y grillas reducidas |
| Supervisor | Escritorio/tablet para gestión | Tablas y cards móviles, formularios modales con columnas que se apilan; paginación de Compras/Inventario depende del ancho/alto |
| Mesero | Móvil táctil | Zonas/categorías desplazables, cards con foto, selector de persona, botones grandes y hojas de ticket/nota/cuenta/cliente; tablet/escritorio expande columnas y separa resumen |
| Cocina | Monitor grande/tablet horizontal | Cards/tickets agrupados, contadores, fullscreen real, layout de zonas/filtros, reglas para pantallas bajas y móvil; movimiento reducido según preferencia |
| Caja | Escritorio con área de cobro y control | Lista y detalle/formulario en columnas, reajuste por ancho/alto; bajo 1100 se reorganiza, bajo768 se apila; comprobante/precuenta tienen formato de impresión |
| Login/2FA | Acceso usable en móvil/escritorio | Distribución del login cambia bajo768 y bajo420; QR, casillas OTP y bloques de recuperación adaptables |

PanelLayout cambia a rail entre768 y1199,98 px y a menú inferior bajo767,98. Mesero tiene reglas específicas bajo360 y desde768/1024/1280 para cantidad de columnas. Cocina contempla bajo576/768 y altura<600. Caja adapta desde1100 y altura650/760. TablaListado admite representación desktop y contenido móvil; no se presupone una tabla idéntica comprimida en todos los tamaños.

Los colores tienen semántica cuando acompañan estado: cocina rojo nuevo/naranja proceso/verde listo; stock normal/alerta; caja faltante/sobrante/cuadrada; unidad administrativa azul Restaurante y verde Pollería. Los íconos, textos y badges también comunican estado; los tonos decorativos de KPI no son nuevos estados persistidos. Esta sección documenta SCSS/componentes y no declara pruebas físicas en todos los dispositivos ni evalúa su calidad.

## 34. Propuestas históricas y partes sin flujo actual

| Elemento encontrado | Estado real en este corte | Evidencia / distinción |
| --- | --- | --- |
| Web pública, clientes, Google Sign-In, carrito/pedidos web y delivery | DESCARTADOS por ahora, no implementados | propuesta-web-clientes-pedidos.md tiene aviso explícito; sin rutas, entidades ni API correspondientes |
| Promociones web/evidencias de pago/envíos de repartidor | No implementados | Solo propuesta histórica, no inferir desde COMBO o cargo Motorizado |
| Supabase Storage | Preparación de interfaz de almacenamiento; sin adaptador cloud | Solo AlmacenImagenesLocal implementado |
| SUNAT/RENIEC/bancos | No integración real | Boleta simulada y autocompletado DNI local; los medios digitales se registran manualmente |
| Historial de Cocina | Ruta con Proximamente | cocina.routes.ts; no pantalla histórica funcional |
| Descuento automático por receta/mermas/ajustes | No flujo de escritura encontrado | Valores y referencias en inventario_movimientos, pero CocinaService no los genera |
| Anular pagos/devolver/corregir boletas/facturar | No acciones implementadas | SQL admite ANULADO/FACTURA/TICKET; API Caja solo cobra/consulta/controla sesión |
| SupervisionDemo | Clase residual no inyectada por pantallas actuales | Su presencia no convierte las pantallas HTTP en maqueta; turnoInicial sí se usa como estado inicial neutro |
| Carga de fotos en Menús | No control visible en versión actual | Manual de imágenes dice que existía; supervision-carta actual no lo integra. Recetas/Combos sí |
| Comentario de FiltrosConsulta: conexión de datos futura | Texto desactualizado | crearConsultaAdmin hace HTTP real; no se modifica comentario en esta tarea |
| Manuales con Flyway V18/V19 y recuentos previos | Evidencia histórica, no versión actual | Este corte verifica V20 y cuenta pruebas desde resultados indicados |
| Texto antiguo de Mesero que bloquea toda salida después de preparación | Debe leerse con excepción de BEBIDA posterior | PedidoService permite cierre sin consumo tras anular solo bebidas en preparación |
| «Autorizar por Supervisor» en mensajes de plato preparado | Mensaje informativo; sin endpoint de excepción identificado | No atribuir permiso de reversión/cobro a un texto |
| M11 ventas/historial | Consultas de pagos/boletas/analítica existentes | No hay un panel de ventas independiente de los ya inventariados |

Los documentos en docs/fuentes son antecedentes DOCX/PDF, no prueba de tecnología/función integrada. PostgreSQL/MySQL, otros roles o arquitecturas de aquellos documentos no reemplazan el código SQL Server/Spring/Angular actual. No se editó documentación anterior para cambiar su historia ni se implementó ninguna propuesta descartada.

## 35. Dependencias y flujos completos entre módulos

### 35.1 Preparación de oferta y venta presencial

Admin registra empleado→crea cuenta con rol→trabajador configura/verifica TOTP→login registra asistencia si turno abierto. Supervisor registra insumos y recetas→arma combo si corresponde→ofrece productos/precios en Menús del negocio→Mesero consulta carta vigente y fotos disponibles. La carta no descuenta inventario ni el combo cambia el stock al crearse.

Mesero abre mesa→Atención ligada a turno/usuario→guarda borrador y persona/nota/cantidad→envía Pedido→Cocina recibe misma atención con todos sus envíos→inicia responsable/preparación→checks opcionales→Pedido terminado→Atención Por cobrar. Caja abre sesión propia→consulta consumo/saldo→registra medios/aplicaciones/boleta→al saldar cierra Atención y libera mesa. Socket avisa y los demás paneles vuelven a consultar. Admin agrega los datos pagados y Supervisor muestra su monitoreo con las medidas explicadas.

### 35.2 Para llevar

Mesero crea Atención sin mesa→elige productos y nombre normalizado→envía→nuevo ticket visible en zonas de Cocina hasta afiliar despacho→Cocina inicia/termina→Caja cobra y emite boleta→Atención cerrada. No hay reparto, ubicación, cliente autenticado ni anticipo web.

### 35.3 Compra e inventario

Supervisor registra proveedor/insumo→registra Compra PENDIENTE→Recepción parcial/total incrementa stock y movimiento trazable→se actualiza avance y listas→Inicio/alertas pueden reflejar stock actual. Receta describe consumos teóricos, pero la preparación actual no genera salida automática; la cadena real termina en la entrada registrada y las consultas.

### 35.4 Adicional o cambio permitido

Atención existente→nuevo borrador→envío adicional conserva historia→si todavía en proceso hereda cocinero; si antes listo vuelve a pendiente→Cocina confirma lo restante→Caja solo cobra una vez sin pendientes. Anular antes de bloqueo o bebida hasta término registra historial y cambia consumo; reemplazo se agrega como línea nueva. Si el consumo restante es cero, salida válida puede liberar mesa sin pago.

### 35.5 Turno y responsabilidades

Horario abre turno automáticamente→logins MFA completados registran asistentes→Supervisor/Admin asigna función temporal a otra persona→/auth/me y guards muestran panel pertinente; servicios/controladores conservan sus permisos reales→preparar cierre notifica→Cocina/meseros terminan pendientes→cajeros cierran sesión→Supervisor finaliza sin impedimentos→próximo negocio/horario. No hay cambio permanente de rol ni logout obligatorio como cierre de asistencia.

### 35.6 Recuperación de acceso y fotos

Contraseña→pérdida temporal de autenticador→código de recuperación único→sesión normal. Si necesita nueva configuración, Admin restablece→versiones anteriores inválidas→próximo login exige QR nuevo. No hay recuperación por Google/correo.

Guardar receta/combo→Producto ID→guardar foto validada→clave en SQL y JPEG en disco→evento catálogo→Mesero recarga carta/URL→preview o placeholder. El adaptador desacopla disco del modelo; el frontend actual no habla con Supabase.

## 36. Inventario granular de funcionalidades existentes

Cada viñeta identifica una capacidad o control verificable, sin convertirla en RF, historia ni tarea. Las capacidades API sin control visible lo indican expresamente; su enumeración no elimina las restricciones descritas.

### Acceso y segundo factor

- Ingresar username y contraseña.
- Marcar campos de acceso incompletos.
- Mostrar u ocultar contraseña de login.
- Impedir doble envío de login.
- Mostrar error de credenciales o cuenta inactiva.
- Mostrar aviso de sesión expirada.
- Devolver desafío temporal después de contraseña correcta.
- Mantener el acceso protegido sin JWT definitivo durante el desafío.
- Generar secreto TOTP inicial.
- Cifrar secreto con clave externa independiente.
- Generar QR de configuración localmente.
- Mostrar QR de configuración en login.
- Mostrar u ocultar clave manual.
- Formatear la clave manual para lectura.
- Copiar clave manual y mostrar confirmación.
- Mostrar tiempo restante del paso MFA.
- Ingresar TOTP en seis casillas.
- Filtrar caracteres no numéricos del TOTP.
- Avanzar foco y retroceder entre casillas OTP.
- Pegar un código OTP completo.
- Verificar y activar TOTP.
- Rechazar TOTP incorrecto.
- Rechazar reutilización de un paso TOTP aceptado.
- Rechazar desafío vencido/consumido o ligado a versión anterior.
- Contabilizar intentos de desafío y fallos MFA persistidos.
- Aplicar bloqueo temporal por fallos.
- Limitar solicitudes de autenticación por IP.
- Limitar fallos de contraseña por cuenta.
- Emitir JWT solo después del segundo factor.
- Registrar último acceso después del segundo factor.
- Registrar asistencia al completar acceso si hay turno.
- Generar diez códigos de recuperación.
- Guardar hashes de recuperación.
- Mostrar recuperación una vez al activar.
- Descargar recuperación como TXT.
- Confirmar guardado y entrar al panel.
- Alternar autenticador y código de recuperación en siguiente acceso.
- Ingresar recuperación en cuatro bloques.
- Pegar un código de recuperación.
- Consumir recuperación una sola vez.
- Volver al formulario de usuario/contraseña.
- Restaurar sesión con JWT y /auth/me.
- Validar estado/rol/MFA/versiones de la cuenta en peticiones.
- Cerrar sesión de la pestaña.
- Redirigir al panel del rol o función temporal.

### Personal y Usuarios

- Listar cargos activos ordenados.
- Listar empleados.
- Buscar empleado por nombre completo.
- Buscar empleado por DNI.
- Filtrar empleados por cargo.
- Filtrar empleados Todos/Activos/Inactivos.
- Ordenar registros de baja/inactivos.
- Abrir formulario de empleado nuevo.
- Registrar nombres y apellidos.
- Registrar DNI de empleado.
- Registrar teléfono y correo personal opcionales.
- Seleccionar cargo de empleado.
- Registrar estado inicial de empleado.
- Validar DNI duplicado.
- Ver ficha de empleado con ojo.
- Editar datos de empleado.
- Sincronizar nombre de su usuario al editar empleado.
- Inactivar empleado desde edición/API.
- Activar empleado sin activar automáticamente su cuenta.
- Abrir confirmación de eliminar empleado.
- Archivar empleado con fecha e historial conservado.
- Inactivar/archivar usuario asociado al dar baja de empleado.
- Impedir baja del empleado de la propia identidad.
- Abrir alta de usuario precargando empleado mediante parámetros de URL.
- Listar cuentas de acceso.
- Buscar usuario por empleado o username.
- Filtrar cuentas por rol permanente.
- Filtrar cuentas Todos/Activos/Inactivos.
- Mostrar empleado, rol y estado de cada cuenta.
- Mostrar fecha de último acceso o ausencia de acceso.
- Mostrar estado 2FA Activo/Pendiente.
- Crear usuario para empleado operativo sin cuenta.
- Fijar empleado desde parámetro de navegación.
- Normalizar y validar username único.
- Ingresar y confirmar contraseña inicial.
- Mostrar u ocultar clave del formulario de usuario.
- Asignar un rol permanente.
- Editar username, rol y activo.
- Restablecer contraseña mediante modal.
- Activar/inactivar usuario según restricciones.
- Confirmar archivado de cuenta.
- Conservar usuario archivado y su historia.
- Proteger al último Administrador activo.
- Impedir autoarchivado/inactivación.
- Abrir confirmación Restablecer 2FA.
- Restablecer secreto/códigos/desafíos sin mostrarlos al Admin.
- Registrar actor y fecha de reset MFA.
- Invalidar accesos previos al reset.
- Cerrar sesión si Admin restablece su propio MFA.

### Administración y analítica

- Elegir periodo Hoy.
- Elegir periodo Ayer.
- Elegir Esta semana.
- Elegir Este mes.
- Elegir Rango personalizado.
- Ingresar fecha Desde y Hasta.
- Filtrar Ambos/Restaurante/Pollería.
- Validar rango de hasta 366 días.
- Mostrar contexto de fechas y referencia del Dashboard.
- Identificar años en comparaciones cuando es necesario.
- Comparar Hoy/Ayer contra mismo día siete días atrás en Dashboard.
- Comparar semana parcial equivalente en Dashboard.
- Comparar mes parcial con mismos días del mes anterior en Dashboard.
- Consultar rango personalizado sin comparación.
- Mostrar ventas cobradas de cuentas cerradas pagadas.
- Contar cuentas pagadas.
- Mostrar promedio por cuenta.
- Mostrar variación de las tres medidas.
- Calcular hora pico de mesas para cada negocio.
- Separar horas pico al consultar Ambos.
- Mostrar ausencia de ocupación registrada.
- Mostrar barras por hora o día.
- Mostrar dona de ventas por negocio.
- Mostrar dona de ventas mesa/para llevar al filtrar una unidad.
- Consultar resumen de ventas por negocio.
- Abrir Importes por día desde Ver análisis.
- Mostrar cierres con diferencia como alerta.
- Abrir Control de caja desde alerta.
- Mostrar insumos actualmente bajo mínimo.
- Abrir Inventario desde alerta.
- Mostrar cantidad y saldo actual por cobrar.
- Abrir Caja Cobros desde alerta.
- Abrir pestaña Productos de Reportes.
- Ordenar productos por importe.
- Ordenar productos por unidades.
- Mostrar ranking de ocho productos.
- Mostrar participación por categoría.
- Mostrar tabla de cantidad/importe/participación por producto.
- Consultar Horarios de atención.
- Mostrar hora de mayor dinero cobrado.
- Mostrar cuentas por modalidad en dona.
- Mostrar mapa de dinero por fecha/día y bloques de dos horas.
- Indicar agrupación de varios días iguales en mapa.
- Mostrar tooltip de importe por celda.
- Destacar franja máxima positiva.
- Consultar Importes por día.
- Consultar lectura determinista de Análisis inteligente.
- Identificar producto de mayor importe y mayor cantidad.
- Mostrar recaudación por fecha de pago.
- Mostrar faltantes y sobrantes separados.
- Contar cierres con diferencia del rango.
- Graficar esperado frente a contado.
- Agrupar cierres por cierre/día/bloque según rango.
- Evitar que faltantes y sobrantes se presenten como cuadrado al compensarse.
- Listar sesiones que se cruzan con rango.
- Buscar sesión por ID/cajero/negocio.
- Filtrar sesiones Todas/Con diferencia/Abiertas/Cerradas.
- Paginar sesiones de ocho en ocho.
- Ver detalle de sesión con arqueo y responsables.
- Ver medios y movimientos de sesión histórica.
- Reintentar consulta analítica fallida.
- Cancelar consulta obsoleta al cambiar filtros.
- Actualizar analítica tras eventos y cambio de día.
- Entrar desde Admin a los cuatro paneles operativos.
- Volver desde un panel operativo a Accesos operativos.

### Supervisor, horarios, turnos y zonas

- Mostrar seis indicadores de Inicio de Supervisor.
- Mostrar pedidos en curso del turno.
- Mostrar pedidos preparados del día según cálculo actual.
- Mostrar cobros del día según cálculo actual.
- Mostrar personal asistente y composición por función.
- Mostrar compras pendientes/parciales.
- Mostrar stock bajo/agotado de insumos activos.
- Consultar monitoreo de sesiones de caja.
- Buscar sesión/responsable en monitoreo.
- Filtrar cajas abiertas/cerradas/todas.
- Consultar monitoreo de Cocina.
- Buscar pedido por código, origen, mesero o producto.
- Filtrar Nuevo/En preparación/Preparado.
- Abrir detalle de pedido desde monitoreo.
- Consultar mesas/atención en monitoreo.
- Buscar mesa por número/zona/mesero/pedido.
- Filtrar mesas libres/ocupadas/por cobrar.
- Consultar horarios base de ambas unidades.
- Editar hora de inicio y fin de horario.
- Abrir turno automáticamente en ventana.
- Revisar apertura al arrancar backend.
- Iniciar turno manual cuando no hay uno en curso.
- Mostrar apertura automática sin responsable humano inventado.
- Mostrar turno actual y contexto de siguiente unidad.
- Mostrar advertencia de horario excedido.
- Preparar cierre de turno.
- Notificar preparación de cierre a operación.
- Consultar impedimentos de cierre.
- Confirmar cierre de turno sin pendientes ni cajas abiertas.
- Consultar personal ingresado al turno.
- Buscar asistente por nombre/username.
- Filtrar personal por función actual.
- Mostrar función permanente/temporal y hora de ingreso.
- Asignar temporal Mesero/Cocina/Caja a otra persona.
- Asignar temporal Supervisor siendo Admin.
- Volver a función permanente.
- Confirmar quitar a otra persona del turno.
- Ocultar acciones de la propia fila y rechazar autoacción en backend.
- Proteger Admin frente a gestión por Supervisor.
- Evitar asistencia duplicada al reingresar.
- Listar zonas con capacidad/mesas.
- Crear zona.
- Editar nombre y cantidades de zona.
- Generar mesas correlativas al aumentar cantidad.
- Mostrar vista previa de numeración de mesas.
- Reducir mesas sin retirar ocupadas.
- Activar/inactivar zona según uso.
- Confirmar eliminación de zona sin referencias que lo impidan.

### Compras y proveedores

- Cambiar vistas Compras/Recepciones/Proveedores.
- Buscar compra por proveedor/código/insumos/fecha/estado.
- Paginar compras según tamaño de pantalla.
- Registrar compra con proveedor activo.
- Mostrar fecha de registro no editable.
- Agregar línea de insumo a compra.
- Quitar línea de compra conservando mínimo visual.
- Seleccionar insumo y mostrar unidad.
- Ingresar cantidad e importe de línea.
- Calcular precio unitario a partir del importe.
- Calcular total de compra.
- Generar código correlativo COMP.
- Guardar compra pendiente sin incrementar stock.
- Ver detalle de compra con ojo.
- Editar compra sin recepción.
- Confirmar cancelación de compra sin recepción.
- Buscar recepción por proveedor/documento/insumo/código.
- Filtrar Por recibir/Recibidas.
- Paginar recepciones.
- Abrir formulario Recibir compra.
- Mostrar comprado/recibido/pendiente por línea.
- Proponer recibir saldo pendiente.
- Marcar línea completa mediante check.
- Escribir cantidad parcial a recibir.
- Validar recepción que no exceda pendiente.
- Confirmar recepción parcial.
- Confirmar recepción total.
- Guardar usuario/fecha de recepción.
- Incrementar stock y crear entrada trazable en la misma transacción.
- Actualizar estado Parcial/Recibida.
- Buscar proveedor por identidad/documento/celular/contacto.
- Paginar proveedores.
- Registrar proveedor.
- Elegir DNI/RUC y ajustar longitud de entrada.
- Filtrar documento/celular a dígitos.
- Registrar razón social/contacto/celular.
- Editar proveedor y su estado.
- Validar documento duplicado.
- Inactivar/reactivar proveedor no archivado.
- Archivar proveedor con confirmación e historia conservada.

### Inventario, producto, receta, combo, carta y foto

- Cambiar pestañas Insumos/Recetas/Combos/Movimientos.
- Buscar insumo por nombre.
- Filtrar insumos activos/inactivos/todos.
- Paginar insumos.
- Crear insumo con stock inicial y mínimo.
- Elegir unidad de insumo.
- Editar nombre/mínimo sin escribir stock actual.
- Convertir kg/g o L/ml con sus cantidades asociadas.
- Calcular estado Normal/Stock bajo/Agotado.
- Solicitar eliminación de insumo.
- Bloquear baja por receta activa/compra pendiente.
- Inactivar insumo con historia.
- Borrar insumo nunca usado.
- Reactivar insumo inactivo.
- Buscar receta por nombre o ingrediente.
- Paginar recetas.
- Crear receta como Producto con insumos.
- Elegir categoría de receta.
- Elegir dónde se vende receta.
- Agregar/quitar filas de ingrediente.
- Elegir insumo y mostrar unidad de receta.
- Ingresar cantidad requerida positiva.
- Editar receta.
- Eliminar solo composición de receta.
- Buscar combo por nombre/componente.
- Paginar combos.
- Crear combo con dos recetas distintas.
- Elegir ámbito de combo.
- Agregar/quitar componentes con mínimo de dos en UI.
- Excluir recetas ya seleccionadas en otra fila.
- Ingresar cantidad de cada componente.
- Editar combo.
- Desactivar combo con confirmación.
- Listar movimientos de inventario.
- Paginar movimientos.
- Consultar movimientos de insumo específico mediante API.
- Listar/crear/editar productos mediante API.
- Activar/inactivar producto mediante API.
- Seleccionar negocio en Menús.
- Filtrar todos o un bloque de menú.
- Mostrar entradas y segundos de Criollo.
- Editar precio común de Criollo.
- Editar platos/precio común de Ejecutivo.
- Editar oferta/precio de Marinos/Brasa/Chifa/Combos/Bebidas.
- Agregar/quitar fila de oferta.
- Filtrar selector por categoría/ámbito/activo y duplicados.
- Guardar bloque conservando otras secciones.
- Alternar disponible/agotado del bloque.
- Crear automáticamente carta inicial ausente.
- Marcar primera carta vigente.
- Consultar/seleccionar vigente mediante API.
- Quitar detalle o cambiar estado individual mediante API.
- Validar coherencia sección/categoría/ámbito.
- Retirar detalles incompatibles al cambiar categoría.
- Cargar foto en ficha de receta.
- Cargar foto en ficha de combo.
- Seleccionar foto WebP/JPG/JPEG/PNG.
- Mostrar formatos, peso y resolución sugerida.
- Validar peso/dimensiones/contenido de foto.
- Mostrar vista previa local.
- Reemplazar selección de foto.
- Quitar foto del producto.
- Normalizar a JPEG reducido sin metadatos.
- Guardar clave de imagen en Producto y archivo en disco.
- Reintentar foto sin duplicar alta ya guardada.
- Limpiar archivo nuevo en rollback/anterior tras commit.
- Servir foto por URL estable de catálogo.
- Mostrar placeholder cuando no existe/falla foto.
- Actualizar catálogo del Mesero después de cambio de foto.

### Atención y operación de Mesero

- Mostrar unidad y estado del turno en móvil.
- Seleccionar zona del salón.
- Conservar zona elegida en navegador.
- Mostrar cards de mesas y su estado derivado.
- Mostrar total de consumo de mesa.
- Mostrar cantidad de comensales de mesa.
- Mostrar minutos desde primer envío.
- Abrir atención en mesa disponible.
- Recuperar atención propia ya abierta.
- Rechazar apertura/edición de mesa ajena ocupada.
- Impedir dos atenciones abiertas para mesa.
- Listar pedidos abiertos de mesas y para llevar.
- Buscar atención por título/código/nombre/resumen.
- Filtrar Todos/Mesas/Para llevar.
- Abrir nuevo para llevar.
- Volver al listado de origen del pedido.
- Mostrar categorías según unidad/carta.
- Buscar plato dentro de categoría.
- Mostrar foto/placeholder de plato.
- Mostrar precio y agotado del producto.
- Seleccionar entrada del menú criollo.
- Elegir Sin entrada sin crear producto ficticio.
- Deshacer entrada elegida antes de segundo.
- Seleccionar segundo y guardar padre/hijo con precio incluido.
- Agregar ejecutivo con precio común.
- Agregar marinos/brasa/chifa/bebidas/combos.
- Elegir persona P1/P2/P3….
- Agregar comensal y guardar total.
- Cambiar persona de línea en borrador.
- Aumentar/reducir cantidad de borrador.
- Quitar borrador al llegar a cero.
- Abrir hoja de nota.
- Guardar observación de plato.
- Abrir ticket y ver líneas/estados/importe.
- Ver resumen por comensal.
- Persistir borrador después de cambios.
- Recuperar borrador al volver/recargar.
- Ordenar escrituras para no pisar cambios recientes.
- Enviar pedido a cocina.
- Solicitar nombre para llevar antes de enviar si falta.
- Normalizar nombre de cliente por palabra.
- Mostrar cantidad de productos nuevos por enviar.
- Agregar segundo envío sin alterar anteriores.
- Confirmar anulación permitida de plato enviado.
- Cancelar bebida durante preparación antes de término de envío.
- Bloquear anulación después de confirmación final.
- Conservar cancelaciones/historial y recalcular consumo.
- Agregar reemplazo como producto nuevo.
- Comprobar salida sin consumo antes de navegar.
- Liberar mesa al cerrar atención vacía válida.
- Conservar mesa si quedan productos.
- Mostrar aviso de plato listo.
- Ocultar globo sin marcar lectura.
- Abrir bandeja de alertas.
- Marcar una alerta leída.
- Marcar todas leídas.
- Mostrar aviso de preparar cierre de turno.

### Cocina

- Consultar tablero del turno con una tarjeta por atención.
- Filtrar por zona activa.
- Recordar zona del monitor.
- Filtrar Todos/Pendientes/Para llevar/Listos.
- Mostrar cantidades de estados.
- Ordenar pendientes por antigüedad y listos recientes al final.
- Agrupar productos iguales con misma nota/estado.
- Mostrar observaciones y entrada incluida de menú.
- Mostrar mesero/origen/cliente para llevar.
- Mostrar antigüedad desde primer envío.
- Entrar/salir de pantalla completa.
- Mostrar error/reintentar consulta de tablero.
- Iniciar preparación y registrar cocinero.
- Afiliar para llevar a zona de despacho al iniciar.
- Mostrar responsable ajeno y bloquear modificación.
- Ocultar checks antes de iniciar.
- Marcar detalle preparado y notificar Mesero.
- Conservar envío en proceso aunque se marquen todos los checks.
- Confirmar Pedido terminado para preparar restantes.
- Pasar atención lista a Por cobrar.
- Incorporar adicionales en la misma tarjeta.
- Recibir anulación/cambios por actualización en tiempo real.

### Caja, cobros y comprobantes

- Consultar sesión propia de caja.
- Abrir caja con fondo inicial.
- Impedir dos sesiones propias abiertas.
- Mostrar efectivo esperado, medios y actividad.
- Registrar entrada de efectivo con motivo.
- Registrar salida de efectivo con motivo y límite de disponible.
- Consultar movimientos propios y obtener cierres propios mediante API.
- Abrir modal de cierre.
- Ingresar contado y calcular diferencia.
- Exigir observación por diferencia.
- Confirmar cierre y conservar valores/responsable.
- Buscar cuenta por mesa o cliente.
- Filtrar cuentas Todas/Mesas/Para llevar.
- Seleccionar cuenta y consultar consumo/saldo.
- Mostrar cantidades ya pagadas y pendientes.
- Consultar pagos anteriores de cuenta.
- Consultar precuenta sin registrar pago.
- Ver e imprimir precuenta.
- Cobrar todo el saldo.
- Elegir cantidades de productos a pagar.
- Mostrar cuánto quedará por pagar.
- Seleccionar Efectivo/Yape/Plin/Tarjeta/Transferencia.
- Combinar hasta cinco partes de medios.
- Editar importe al combinar.
- Quitar parte de pago.
- Ingresar referencia digital opcional.
- Verificar suma exacta de medios.
- Ingresar efectivo recibido.
- Calcular vuelto.
- Ingresar DNI/nombre opcionales de boleta.
- Autocompletar nombre ficticio local por DNI y permitir corregirlo.
- Confirmar cobro con UUID de operación.
- Reintentar el mismo cobro sin duplicar pago.
- Rechazar clave reutilizada con datos distintos.
- Guardar aplicaciones monetarias a productos.
- Emitir boleta simulada correlativa por cobro.
- Conservar copia JSON inmutable de boleta.
- Mostrar resultado parcial o cuenta pagada.
- Cerrar atención/liberar mesa al saldar.
- Abrir lista de comprobantes del contexto.
- Buscar boleta por número/cliente/DNI/mesa/código.
- Ver detalle de boleta previa.
- Reimprimir boleta guardada.

### Infraestructura visible compartida

- Navegar paneles con guards de sesión/rol.
- Mostrar menú lateral/rail/barra inferior según dispositivo.
- Mostrar nombre, rol, iniciales y función temporal.
- Mostrar acceso al panel temporal desde armazón común.
- Mostrar retorno al panel permanente.
- Abrir/cerrar modales mediante botones/X/fondo/Escape.
- Mostrar estados vacíos y sin coincidencias.
- Mostrar errores HTTP/reglas en contexto.
- Reintentar lecturas fallidas donde hay control.
- Paginar listas locales y ajustar página válida.
- Obtener pase WebSocket de un uso.
- Autenticar handshake sin JWT en URL.
- Reconectar socket con espera incremental.
- Invalidar datos y recuperarlos por HTTP tras evento.
- Actualizar catálogo al reconectar.
- Mostrar estado de conexión en monitor operativo.
- Usar API relativa y proxy para otros dispositivos LAN.

## 37. WebSocket y actualización en tiempo real

Canal real: /ws/pedidos, WebSocket de texto nativo, sin SockJS/STOMP/broker externo. Antes de abrir, Angular autenticado llama POST /api/v1/pedidos/eventos/conexion y recibe ticket UUID válido treinta segundos y de un uso. ConexionPedidos conserva pases en ConcurrentHashMap, limpia vencidos y los consume en handshake; comprueba que la cuenta siga habilitada. No hay tabla de pases ni JWT incrustado en URL. El handshake valida ticket y orígenes CORS configurados. La conexión no constituye otro panel ni concede permisos a las lecturas posteriores.

| Evento | Publicador real | Consumidores / efecto |
| --- | --- | --- |
| PEDIDOS_ACTUALIZADOS | Servicios de atención/pedidos, Cocina y Caja, tras sus cambios transaccionales; también al conectar | Mesero recarga atención/mesas, Cocina tablero, Caja estado, Supervisor operación, Admin analítica; cada API vuelve a autorizar |
| TURNO_EN_CIERRE | TurnoService al preparar cierre | PedidosTiempoReal emite cierrePreparado y cambios; armazón operativo muestra aviso y consumidores actualizan |
| CATALOGO_ACTUALIZADO | ImagenProductoActualizada después de cambio de foto | Mesero consulta carta vigente; flujo separado de escrituras de pedido |

TransactionalEventListener envía después del commit; el mensaje solo lleva tipo, sin datos personales/consumo completo. Las sesiones se guardan en memoria y se decoran para concurrencia/envío acotado; al fallar conexión se retira/cierra. No se encontró revocación activa de un socket ya establecido al cambiar MFA/rol: las siguientes consultas HTTP sí validan JWT/cuenta y los mensajes no incluyen contenido del negocio. El pase comprueba cuenta activa al consumirse; no es un segundo JWT con todos sus claims/versiones.

PedidosTiempoReal obtiene un pase nuevo por reconexión, empieza a reintentar en un segundo y aumenta hasta veinte segundos. Al abrir conexión marca conectado, invalida catálogo y recibe aviso inicial de pedidos para recuperar cambios perdidos. Al destruir/cambiar identidad cierra socket y temporizadores del efecto. No existe replay de eventos guardado en SQL ni garantía de recibir cada mensaje histórico: recupera el estado vigente por HTTP.

HTTP sigue siendo el transporte de altas, ediciones, preparaciones, pagos, fotos y consultas. El socket no reemplaza la transacción ni comunica comandos del navegador para cobrar. No se publica automáticamente cualquier modificación de cualquier catálogo: el evento catálogo identificado está ligado a fotos. Inicio de Supervisor añade consulta periódica de operación cada 30 segundos; /auth/me se refresca cada 20 segundos en el armazón y los relojes visuales tienen sus propios intervalos. Esos temporizadores no sustituyen las transacciones ni el canal de invalidación.

## 38. Trazabilidad principal y mapa de lectura

Las rutas siguientes son relativas a la raíz del repositorio; las secciones 22–24 añaden evidencia concreta por tabla/entidad/controlador.

| Área | Frontend | Backend / migraciones |
| --- | --- | --- |
| Inicio/rutas/layout | frontend/src/app/app.routes.ts; core/guards; core/layout/panel-layout; auth/paneles.ts | seguridad/config/SecurityConfig.java y JwtAuthenticationFilter.java |
| Login y MFA | auth/login/login.ts/html/scss; auth.service.ts; interceptor | seguridad/api, service y mfa; usuarios/model/Usuario.java; V20 |
| Empleados/cuentas | paneles/admin/empleados y usuarios; personal | empleados y usuarios api/service/model; V2–V6/V20 |
| Admin analítica | paneles/admin/dashboard, reportes, control-caja y analitica; shared/ui/filtros-consulta | reportes/api/AnaliticaController.java; reportes/service/AnaliticaService.java; tablas operativas V1/V18 |
| Supervisor Inicio | supervision/supervision-inicio e inicio.monitoreo.ts | supervision/service/OperacionService.java y api |
| Turnos | turnos/turnos.service.ts; supervision/turnos | turnos/service/TurnoService.java; AperturaTurnoProgramada.java; V9/V12–V14 |
| Zonas/mesas | zonas/zonas.service.ts; supervision/zonas | zonas/api/service/model; V1/V9 |
| Compras/proveedores | supervision/compras; inventario/compras.service.ts y proveedores.service.ts | compras y proveedores; V1/V7/V11 |
| Insumos/movimientos | supervision/inventario; inventario/insumos.service.ts y movimientos.service.ts | insumos e inventario; V1/V7 |
| Recetas/combos | supervision/inventario; carta/productos.service.ts y recetas.service.ts | productos/service/ProductoService.java y RecetaService.java; V1/V8/V10 |
| Menús/carta | supervision/carta; carta/cartas.service.ts y carta.api.ts | productos/service/CartaService.java y CoherenciaCartaService.java; V8/V10 |
| Imágenes | carta/editor-imagen-producto.ts e imagenes-producto.service.ts; shared/ui/foto-producto | productos/imagenes; V19; app.archivos en application.properties |
| Atención Mesero | paneles/mesero/salon, pedidos, pedido y datos/mesero.salon.ts; pedidos/atenciones.service.ts | pedidos/api/PedidoController.java; service/PedidoService.java; model; V1/V8/V15 |
| Cocina | paneles/cocina/cocina-inicio, pedido y datos | cocina/service/CocinaService.java y CocinaResponse.java; V16/V17 |
| Caja | paneles/caja/caja-inicio, datos y comprobante | caja/api/CajaController.java, CajaRequest/CajaResponse; service/CajaService.java; V18 |
| Tiempo real | pedidos/pedidos-tiempo-real.ts y suscriptores operativos | pedidos/tiemporeal; eventos de servicios; sin tabla propia |
| Validación/errores | core/errores/api-error.ts; shared/texto; formularios | shared/error/ApiExceptionHandler.java; shared/texto; api/dto y CHECK/FK |
| Presentación adaptativa | styles/_paneles.scss, _datos.scss, _mesero.scss, _cocina.scss, _caja.scss | No aplica a persistencia |
| Configuración/pruebas | package.json, angular.json, proxy.conf.js; src/**/*.spec.ts | pom.xml, application.properties, src/test; scripts/setup-dev.ps1 |

El prefijo Java de los paquetes de esta tabla es backend/src/main/java/com/laramadita/backend/. Las referencias frontend abreviadas se interpretan bajo frontend/src/app/ salvo las rutas de estilos/configuración expresamente completas. La fuente oficial SQL es backend/src/main/resources/db/migration/. Las 33 entidades y los 98 endpoints se listaron desde esos archivos, no desde un contrato propuesto.

## 39. Límites de certeza del inventario y cierre del alcance documental

- El metadato SQL corresponde a la instalación local consultada y al corte indicado. No demuestra que otra PC tenga el mismo esquema, fotos o variables ni que Azure/cloud esté desplegado.
- Se describe interfaz desde rutas/plantillas/handlers y tests; no se ejecutó una nueva atención/cobro real ni se midió una impresora o tablet física. La respuesta externa de bancos/RENIEC/SUNAT no puede determinarse porque no existe esa integración.
- El código no registra salida física de clientes ni sensores/aforo: hora pico solo aproxima ocupación por Atención. Tampoco permite deducir ganancia/merma real a partir de precios y recetas.
- Algunas columnas/estados tienen soporte de esquema sin una transición operativa visible: CERRADO de Pedido, CERRADA de Carta, ANULADO de Pago, FACTURA/TICKET, tipos de ajustes/consumo de inventario, campos de dirección. Se documentó su existencia sin afirmar que un usuario pueda ejecutarlos.
- Las autorizaciones temporales deben leerse endpoint por endpoint: no se demuestra un permiso de backend por la presencia de un enlace que el guard permite. La evidencia concreta es la expresión del controlador y las comprobaciones de servicio.
- La discrepancia de foto en Menús, la semántica de KPI de Supervisor y los comentarios/manuales de etapas previas se registraron conforme al código actual. No se implementó una corrección para hacerlos coincidir con una conversación anterior.
- El backend tiene resultados previos verificables; el frontend se probó en esta revisión. La suite pasa, pero producción está bloqueada por presupuesto de login.scss. No se declara «todo compila» ni una validación SQL nueva completa a partir del solo inventario.
- La lista granular cuenta capacidades y controles, incluidos los de API expresamente identificados. No es una estimación de historias, épicas, requisitos ni puntos de esfuerzo; varias capacidades comparten transacción y permisos.

Este trabajo agrega únicamente este documento versionable. No crea tablas, endpoints, pantallas, migraciones ni cambios funcionales; no convierte el inventario a artefactos académicos/backlog. No se realizó commit, push ni cambio de rama.
