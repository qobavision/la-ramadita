/*
  Limpieza local: las mesas siguen OCUPADA porque al probar el panel Mesero
  se abrieron atenciones y Caja (M09) aún no las cierra ni deja la mesa libre.

  Ejecutar en SSMS contra LaRamadita (una vez). No es una migración Flyway.
*/

UPDATE dbo.atenciones
SET estado = N'CERRADA',
    fecha_fin = SYSUTCDATETIME()
WHERE estado IN (N'ABIERTA', N'PENDIENTE_PAGO');

UPDATE dbo.mesas
SET estado = N'DISPONIBLE'
WHERE estado IN (N'OCUPADA', N'PENDIENTE_PAGO');

SELECT estado, COUNT(*) AS mesas
FROM dbo.mesas
GROUP BY estado;
