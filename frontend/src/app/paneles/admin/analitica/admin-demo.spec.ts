import { rangoDe, rankingProductos, sinDatos, VentaAdmin } from './admin-datos';

describe('contratos reales de analítica', () => {
  it('el estado vacío no contiene ventas, pendientes ni stock inventado', () => {
    expect(sinDatos().ventas).toEqual([]);
    expect(sinDatos().cuentasPendientes).toBe(0);
    expect(sinDatos().stockBajo).toBe(0);
  });
  it('valida rangos y limita la consulta anual', () => {
    expect(rangoDe('rango', '2026-02-01', '2026-01-01').error).toBeTruthy();
    expect(rangoDe('rango', '2024-01-01', '2026-01-01').error).toBeTruthy();
  });
  it('el ranking usa el importe histórico y suma unidades por producto', () => {
    const linea = { producto: { id: 7, nombre: 'Lomo', categoria: 'Platos', precio: 2000, unidad: 'ambas' as const }, cantidad: 2, importe: 4000 };
    const venta: VentaAdmin = { id: 1, codigo: '#1', fecha: '2026-11-09', hora: '13:00', unidad: 'restaurante', modalidad: 'Mesa', referencia: 'Mesa 1', lineas: [linea], pagos: [], total: 4000 };
    expect(rankingProductos([venta, { ...venta, id: 2 }])[0]).toMatchObject({ cantidad: 4, importe: 8000 });
  });
});
