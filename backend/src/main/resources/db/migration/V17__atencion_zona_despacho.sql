ALTER TABLE dbo.atenciones
    ADD zona_despacho_id INT NULL
    CONSTRAINT FK_atenciones_zona_despacho REFERENCES dbo.zonas (zona_id);
