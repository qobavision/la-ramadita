# la-ramadita
Sistema Integral de Gestión para Restaurante y Pollería La Ramadita

El acceso de trabajadores usa contraseña + TOTP obligatorio (Google Authenticator, Microsoft Authenticator o 2FAS), con configuración inicial, códigos de recuperación y restablecimiento por Administrador. [Manual de acceso y 2FA](docs/manuales/autenticacion-2fa.md). Requiere `MFA_ENCRYPTION_KEY` en el backend; `scripts/setup-dev.ps1` prepara la clave local sin guardarla en Git.

Las imágenes de platos, bebidas y combos se gestionan desde Supervisor, vinculadas al producto y almacenadas fuera de SQL Server. Configuración, límites, endpoints y preparación para almacenamiento cloud: [manual de imágenes](docs/manuales/imagenes-productos.md).
