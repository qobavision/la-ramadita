-- M01: segundo factor obligatorio para cuentas internas. Sin semillas de secretos.
ALTER TABLE dbo.usuarios ADD
    mfa_activo BIT NOT NULL CONSTRAINT DF_usuario_mfa_activo DEFAULT (0),
    mfa_secreto_cifrado NVARCHAR(512) NULL,
    mfa_ultimo_paso BIGINT NOT NULL CONSTRAINT DF_usuario_mfa_paso DEFAULT (-1),
    mfa_version INT NOT NULL CONSTRAINT DF_usuario_mfa_version DEFAULT (0),
    mfa_fallos INT NOT NULL CONSTRAINT DF_usuario_mfa_fallos DEFAULT (0),
    mfa_bloqueado_hasta DATETIME2(0) NULL,
    mfa_restablecido_en DATETIME2(0) NULL,
    mfa_restablecido_por INT NULL REFERENCES dbo.usuarios(usuario_id);
GO
CREATE TABLE dbo.auth_desafios_mfa (
    desafio_hash CHAR(64) NOT NULL PRIMARY KEY,
    usuario_id INT NOT NULL REFERENCES dbo.usuarios(usuario_id),
    version_mfa INT NOT NULL,
    password_huella CHAR(64) NOT NULL,
    configuracion BIT NOT NULL,
    expira_en DATETIME2(0) NOT NULL,
    intentos INT NOT NULL DEFAULT (0),
    consumido BIT NOT NULL DEFAULT (0)
);
CREATE INDEX IX_desafio_mfa_usuario ON dbo.auth_desafios_mfa(usuario_id, expira_en);
CREATE TABLE dbo.usuario_mfa_recuperacion (
    usuario_id INT NOT NULL REFERENCES dbo.usuarios(usuario_id),
    codigo_hash CHAR(64) NOT NULL,
    usado_en DATETIME2(0) NULL,
    PRIMARY KEY (usuario_id, codigo_hash)
);
