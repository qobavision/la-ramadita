ALTER TABLE dbo.pedidos DROP CONSTRAINT CK_pedidos_estado;
ALTER TABLE dbo.pedidos ADD CONSTRAINT CK_pedidos_estado
    CHECK (estado IN (N'BORRADOR', N'ENVIADO_COCINA', N'EN_PREPARACION', N'PREPARADO', N'CERRADO', N'CANCELADO'));

ALTER TABLE dbo.pedido_detalle DROP CONSTRAINT CK_pedido_detalle_cocina;
ALTER TABLE dbo.pedido_detalle ADD CONSTRAINT CK_pedido_detalle_cocina
    CHECK (estado_cocina IN (N'PENDIENTE', N'EN_PREPARACION', N'PREPARADO'));

ALTER TABLE dbo.pedido_historial DROP CONSTRAINT CK_historial_tipo;
ALTER TABLE dbo.pedido_historial ADD CONSTRAINT CK_historial_tipo
    CHECK (tipo_evento IN (N'MODIFICACION', N'CANCELACION', N'INICIO_PREPARACION', N'PREPARACION'));

ALTER TABLE dbo.pedidos ADD fecha_inicio_preparacion DATETIME2(0) NULL,
    iniciado_por_usuario_id INT NULL, fecha_preparado DATETIME2(0) NULL;
ALTER TABLE dbo.pedidos ADD CONSTRAINT FK_pedidos_iniciado_por
    FOREIGN KEY (iniciado_por_usuario_id) REFERENCES dbo.usuarios(usuario_id);
