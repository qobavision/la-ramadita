/* ============================================================
   V15 - Datos del mesero sobre atenciones y detalle
   ------------------------------------------------------------
   El diseño aprobado del panel Mesero necesita:
   - nombre del cliente en para llevar
   - cantidad de comensales de la mesa
   - número de persona (P1, P2, P3) en cada línea

   V1 a V14 no se modifican. El código visual #015 se deriva
   del atencion_id; no se agrega columna de código.
   ============================================================ */

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF COL_LENGTH('dbo.atenciones', 'nombre_cliente') IS NULL
BEGIN
    ALTER TABLE dbo.atenciones
        ADD nombre_cliente NVARCHAR(120) NULL;
END;
GO

IF COL_LENGTH('dbo.atenciones', 'cantidad_comensales') IS NULL
BEGIN
    ALTER TABLE dbo.atenciones
        ADD cantidad_comensales INT NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_atenciones_comensales' AND parent_object_id = OBJECT_ID(N'dbo.atenciones')
)
BEGIN
    ALTER TABLE dbo.atenciones
        ADD CONSTRAINT CK_atenciones_comensales
            CHECK (cantidad_comensales IS NULL OR cantidad_comensales >= 1);
END;
GO

IF COL_LENGTH('dbo.pedido_detalle', 'comensal_numero') IS NULL
BEGIN
    ALTER TABLE dbo.pedido_detalle
        ADD comensal_numero INT NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_pedido_detalle_comensal' AND parent_object_id = OBJECT_ID(N'dbo.pedido_detalle')
)
BEGIN
    ALTER TABLE dbo.pedido_detalle
        ADD CONSTRAINT CK_pedido_detalle_comensal
            CHECK (comensal_numero IS NULL OR comensal_numero >= 1);
END;
GO
