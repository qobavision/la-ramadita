# Acceso interno y autenticación de dos factores

Estado actual: contraseña + TOTP obligatorio para ADMINISTRADOR, SUPERVISOR, MESERO, COCINA y CAJA. Aplica a cuentas de usuarios; un empleado sin usuario no configura 2FA.

Google Authenticator, Microsoft Authenticator y 2FAS generan códigos compatibles con este sistema. No se inicia sesión con una cuenta Google: la propuesta de web pública/clientes/delivery está descartada por ahora.

## Primer acceso

1. Administrador crea la cuenta del trabajador como hasta ahora.
2. El trabajador introduce usuario y contraseña. Si son correctos, recibe un desafío temporal, **todavía no un JWT**, ni se registra último acceso/asistencia.
3. El login muestra un QR. En su aplicación Authenticator elige agregar cuenta y lo escanea. También puede escribir la clave manual, con cuenta basada en tiempo.
4. Introduce los seis dígitos de La Ramadita.
5. El backend valida el código, activa 2FA y recién entonces emite JWT y registra acceso/asistencia.
6. Se muestran diez códigos de recuperación una sola vez. Puede descargarlos; debe guardarlos en un lugar seguro antes de continuar al panel.

No compartir QR, clave manual ni recuperación. El Administrador no puede consultarlos en Usuarios. La pantalla de configuración pertenece al trabajador que acaba de verificar su contraseña.

## Accesos siguientes y recuperación

Usuario y contraseña → código de la aplicación → panel del rol/función vigente.

Si el autenticador no está disponible, usar «Usar un código de recuperación» después de introducir la contraseña. Cada código de recuperación funciona una sola vez. No reemplaza la contraseña ni desactiva TOTP. No se vuelven a mostrar los códigos actuales ni se descargan desde Administración.

TOTP usa seis dígitos, HMAC-SHA1 y pasos de 30 segundos, con tolerancia de un paso anterior o siguiente. Un código ya aceptado no vuelve a aceptarse, incluso desde otro desafío. Si acaba de configurar 2FA y vuelve a entrar enseguida, esperar al siguiente código. Activar fecha/hora automática en servidor y teléfono. El algoritmo y la protección contra repetición siguen [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238).

El desafío dura cinco minutos y no es válido como Bearer/JWT. Al recargar la pantalla se vuelve a pedir contraseña; el desafío, QR y códigos no se guardan en sessionStorage/localStorage. El JWT definitivo conserva el almacenamiento y duración existentes.

## Restablecer 2FA

Administrador → Usuarios muestra **2FA: Activo o Pendiente** y la acción «Restablecer 2FA», también en vista móvil. Requiere confirmación.

La operación elimina la asociación con el autenticador, borra códigos de recuperación y desafíos, incrementa la versión de seguridad e invalida todos los JWT anteriores de esa cuenta. Se guardan fecha y Administrador responsable. No cambia contraseña, empleado ni rol.

El siguiente acceso correcto con contraseña obliga a configurar un secreto/QR nuevos. Si un Administrador restablece su propio 2FA, su sesión termina y debe volver a entrar. El Administrador nunca recibe el secreto o los códigos del trabajador restablecido.

Si el único Administrador pierde simultáneamente autenticador y recuperación, no hay un endpoint público de emergencia. Se necesita recuperación técnica controlada por el responsable de la instalación, con verificación de identidad y respaldo. No se incluye un bypass de MFA.

## Protección del secreto y de las sesiones

- El secreto TOTP se genera con SecureRandom (160 bits) y se guarda **cifrado**, nunca en texto plano.
- Cifrado AES-256-GCM: IV aleatorio de 12 bytes, etiqueta de 128 bits, prefijo de versión y contexto ligado al ID del usuario. Alterar el cifrado o copiarlo a otra cuenta impide abrirlo.
- MFA_ENCRYPTION_KEY contiene 32 bytes en Base64; es independiente de JWT_SECRET, vive en las variables del servidor y no se envía a Angular ni se guarda en Git.
- Los diez códigos de recuperación tienen 80 bits aleatorios cada uno. Se guarda SHA-256 de usuario + código normalizado; no es un hash de una contraseña elegida por una persona. SQL consume cada código con una actualización condicional, bajo bloqueo del usuario.
- Cada desafío aleatorio tiene 256 bits. SQL guarda solo su hash, caducidad, intentos, versión de seguridad y huella del hash de contraseña. No sirve como sesión y se consume al completar el segundo factor.
- El JWT definitivo incluye marca MFA y versión. En cada petición se vuelven a consultar usuario, rol, habilitación y versión actuales. Tokens del login anterior sin MFA se rechazan; restablecer 2FA o contraseña, cambiar cuenta/rol o desactivar/archivar invalida sesiones según la versión.
- Una contraseña que cambia mientras se completa el primer factor también invalida el desafío: la versión se toma del principal realmente autenticado y se comprueba bajo bloqueo.
- Último acceso y asistencia solo cambian al completar ambos factores. Se mantienen asignaciones temporales y permisos existentes.

Las respuestas de autenticación usan Cache-Control: no-store. Los DTO de login, desafío, verificación y sesión tienen representación de log protegida; el nivel de trazas web se configura en INFO y se desactiva el registro de binds SQL. No registrar cuerpos de autenticación en proxies o herramientas de monitoreo.

En una instalación deben usarse HTTPS/WSS y una clave/respaldo protegidos; el QR contiene el secreto del trabajador. TOTP funciona localmente sin Internet, pero requiere relojes correctos. [Criterios de MFA y recuperación](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html).

## Límites de intentos

- Máximo 60 solicitudes por minuto y dirección remota en las rutas de login/verificación.
- Ocho contraseñas fallidas por cuenta bloquean nuevos intentos durante una ventana de 15 minutos.
- Cada desafío admite cinco fallos.
- Ocho fallos de segundo factor por usuario bloquean MFA durante 15 minutos; este contador/bloqueo persiste en SQL y no se reinicia por volver a escribir la contraseña correcta ni por reiniciar el backend.
- Completar MFA correctamente limpia el contador del segundo factor. Tras vencer el bloqueo se permite reintentar.
- Los límites locales de IP/contraseña usan memoria acotada y expiran; se reinician al reiniciar el proceso. Los de MFA se conservan en SQL.
- No se confía en un X-Forwarded-For arbitrario. Si se incorpora una pasarela, debe configurarse explícitamente la procedencia confiable de direcciones.

Códigos incorrectos/reutilizados o desafío inválido: 401, sin JWT. Límite de cuenta/IP/MFA: 429. Las respuestas no incluyen el código recibido.

## API

| Método y ruta | Resultado / permiso |
| --- | --- |
| POST /api/v1/auth/login | Público: usuario/password válidos → PasoMfaResponse; nunca JWT |
| POST /api/v1/auth/mfa/verificar | Público con desafío: código + recuperacion=false/true → LoginResponse solo tras éxito |
| GET /api/v1/auth/me | JWT MFA vigente; perfil y función actual |
| GET /api/v1/usuarios | Solo Administrador; agrega mfaActivo sin secretos |
| PATCH /api/v1/usuarios/{id}/mfa/restablecer | Solo Administrador activo; respuesta de usuario sin secretos |

PasoMfaResponse: estado CONFIGURAR_2FA o VERIFICAR_2FA, desafio, expiraEn, qr y claveManual. QR/clave solo aparecen si la cuenta está pendiente de configuración.

VerificarMfaRequest: desafio, codigo y recuperacion (booleano). LoginResponse conserva token, tipo, expiraEn y usuario; agrega codigosRecuperacion (diez códigos solo al activar, lista vacía en accesos posteriores).

Angular conserva el login actual y añade los pasos y el listado inicial de recuperación. No persiste desafíos/QR/códigos; solo guarda el JWT después de verificar MFA. El interceptor permite corregir un segundo factor incorrecto sin confundirlo con una sesión expirada.

## SQL y migración V20

V20__usuarios_mfa_totp.sql extiende usuarios:

- mfa_activo, mfa_secreto_cifrado, mfa_ultimo_paso y mfa_version.
- mfa_fallos y mfa_bloqueado_hasta.
- mfa_restablecido_en y mfa_restablecido_por (usuario Administrador responsable).

Crea auth_desafios_mfa y usuario_mfa_recuperacion. No agrega clientes, identidades Google ni otro sistema de usuarios. Todas las cuentas existentes empiezan pendientes y deben configurar TOTP; no hay cuentas exentas.

Usuario usa actualizaciones por columnas modificadas para que una edición de perfil o último acceso no sobrescriba cambios de MFA realizados desde otra sesión. La validación, el consumo de desafío/recuperación y la creación de sesión se coordinan dentro de una transacción y con bloqueo de usuario. Los fallos de verificación se confirman pese al 401 para no perder los límites.

Flyway sigue controlando el esquema y JPA conserva ddl-auto=validate. No modificar V1–V19.

## Configuración y respaldo

scripts/setup-dev.ps1 genera MFA_ENCRYPTION_KEY si falta y conserva una existente. No imprime el valor. Después de configurarla, reiniciar terminal/backend para recoger la variable. En una terminal ya abierta puede cargarse sin mostrarla:

```powershell
$env:MFA_ENCRYPTION_KEY = [Environment]::GetEnvironmentVariable('MFA_ENCRYPTION_KEY', 'User')
```

Para esta instalación la clave local ya quedó generada en el usuario de Windows. Otras instalaciones deben generar su propia clave. Si varios procesos del mismo servidor usan la misma base, necesitan la misma clave de cifrado.

Respaldar la clave en un lugar seguro fuera del repositorio, además de SQL. Restaurar la base con una clave distinta impide verificar los secretos TOTP almacenados. No cambiarla como si fuera una contraseña de usuario; una rotación requiere un procedimiento de recifrado o restablecimiento controlado. El backend falla al arrancar si falta o no tiene el formato requerido, sin desactivar MFA silenciosamente.

Los códigos de recuperación guardados por el trabajador son distintos de esta clave del servidor. El Administrador no debe pedirle que comparta sus códigos.

## Validación inicial de 2FA

Pasaron 298 pruebas backend y 190 frontend. Se verificaron vector RFC, cifrado/AAD, generación y lectura real del QR, contrato HTTP sin JWT en el primer factor, activación, código incorrecto/repetido, login activo, recuperación de un solo uso, desafío vencido, cambios de password/estado, límites y restablecimiento con revocación. Las pruebas de flujo usan SQL Server real y revierten sus datos; frontend cubre el recorrido y Administración.

Angular compila, con advertencias de tamaño del bundle inicial y dos SCSS existentes. Flyway validó 20 migraciones y dbo en V20; JPA inició con ddl-auto=validate. No se modificaron migraciones anteriores. El agente no realizó commit, push ni cambio de rama; durante el trabajo el workspace cambió externamente de feature/dashboard-dueno a feature/panel-mesero.

## Verificación de la entrega del 2 de diciembre de 2026

Los estilos del segundo factor y recuperación están en `login-mfa.scss`; la estructura y el formulario de acceso permanecen en `login.scss`. El componente carga ambas hojas, con MFA primero, conservando las declaraciones y su cascada. Cada hoja queda por debajo del límite de error de 8 kB configurado en Angular: 6,73 kB y 5,70 kB, respectivamente. El tamaño total de estilos se conserva; esta separación organiza el código por responsabilidad.

`npm.cmd run build` finaliza correctamente. Permanecen advertencias de tamaño del paquete inicial y de estilos, sin aumentar los límites de `angular.json`. `npm.cmd test -- --watch=false` pasa las 201 pruebas del frontend. En esta verificación no se ejecutaron migraciones ni pruebas sobre SQL Server.

