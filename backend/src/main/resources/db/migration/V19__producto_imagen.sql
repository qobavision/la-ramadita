-- M04/M05: referencia opaca; el binario permanece fuera de SQL Server.
ALTER TABLE dbo.productos ADD imagen_clave NVARCHAR(100) NULL;
GO
CREATE UNIQUE INDEX UX_productos_imagen_clave ON dbo.productos(imagen_clave)
    WHERE imagen_clave IS NOT NULL;
