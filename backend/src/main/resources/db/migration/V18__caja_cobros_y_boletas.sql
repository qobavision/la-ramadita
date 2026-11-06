-- M09/M10: agrupa los medios de un cobro y conserva la boleta emitida.
-- Se reutilizan caja_sesiones, caja_movimientos, pagos y pago_detalle de V1.
CREATE UNIQUE INDEX UX_caja_usuario_abierta
    ON dbo.caja_sesiones(usuario_apertura_id) WHERE estado = N'ABIERTA';

CREATE TABLE dbo.caja_cobros (
    cobro_id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    atencion_id INT NOT NULL REFERENCES dbo.atenciones(atencion_id),
    caja_sesion_id INT NOT NULL REFERENCES dbo.caja_sesiones(caja_sesion_id),
    usuario_id INT NOT NULL REFERENCES dbo.usuarios(usuario_id),
    clave_operacion NVARCHAR(36) NOT NULL,
    huella NVARCHAR(64) NOT NULL,
    monto DECIMAL(12,2) NOT NULL CHECK (monto > 0),
    efectivo_recibido DECIMAL(12,2) NOT NULL CHECK (efectivo_recibido >= 0),
    vuelto DECIMAL(12,2) NOT NULL CHECK (vuelto >= 0),
    fecha_cobro DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_cobro_clave UNIQUE (clave_operacion)
);

ALTER TABLE dbo.pagos ADD cobro_id INT NULL REFERENCES dbo.caja_cobros(cobro_id);
GO
CREATE INDEX IX_pago_cobro ON dbo.pagos(cobro_id);
CREATE INDEX IX_cobro_atencion ON dbo.caja_cobros(atencion_id);

ALTER TABLE dbo.comprobantes ADD
    cobro_id INT NULL REFERENCES dbo.caja_cobros(cobro_id),
    contenido_json NVARCHAR(MAX) NULL;
GO
CREATE UNIQUE INDEX UX_comprobante_cobro ON dbo.comprobantes(cobro_id) WHERE cobro_id IS NOT NULL;

-- La secuencia no reutiliza números aunque una transacción se revierta.
DECLARE @siguiente INT = (SELECT COALESCE(MAX(numero), 0) + 1
    FROM dbo.comprobantes WHERE tipo = N'BOLETA' AND serie = N'B001');
DECLARE @sentencia NVARCHAR(200) = N'CREATE SEQUENCE dbo.boleta_numero AS INT START WITH '
    + CONVERT(NVARCHAR(20), @siguiente) + N' INCREMENT BY 1';
EXEC sys.sp_executesql @sentencia;
