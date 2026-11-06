import {
  filtrarCajasMonitoreo,
  filtrarMesasMonitoreo,
  mesasMonitoreoDe,
  mesasMonitoreoIniciales,
  resumenMesas,
  resumenProductos,
} from './inicio.monitoreo';

describe('inicio.monitoreo', () => {
  it('resume el contenido de cocina sin listar todo', () => {
    expect(resumenProductos(['Pollo', 'arroz', 'ensalada', 'papa', 'gaseosa'])).toBe('Pollo + arroz +3 más');
    expect(resumenProductos(['Lomo saltado'])).toBe('Lomo saltado');
  });

  it('filtra las sesiones de caja por estado', () => {
    const cajas = [
      { id: 99, nombre: 'Caja 99', zona: 'Restaurante', responsable: 'Ana', horaApertura: '08:00', estado: 'Abierta' as const, monto: 10 },
      { id: 100, nombre: 'Caja 100', zona: 'Restaurante', responsable: 'Luis', horaApertura: '09:00', estado: 'Cerrada' as const, monto: 0 },
    ];
    expect(filtrarCajasMonitoreo(cajas, 'Abierta')).toHaveLength(1);
    expect(filtrarCajasMonitoreo(cajas, 'Cerrada')).toHaveLength(1);
    expect(filtrarCajasMonitoreo(cajas, 'Todas')).toHaveLength(2);
    expect(filtrarCajasMonitoreo(cajas, 'Todas', '99')).toHaveLength(1);
  });

  it('parte sin mesas de ejemplo y filtra por estado', () => {
    expect(mesasMonitoreoIniciales()).toEqual([]);
    const mesas = [
      { id: 1, nombre: 'Mesa 01', zona: 'Salón', estado: 'Ocupada' as const, mesero: null, pedido: null, tiempo: null, total: null },
      { id: 2, nombre: 'Mesa 02', zona: 'Salón', estado: 'Libre' as const, mesero: null, pedido: null, tiempo: null, total: null },
    ];
    expect(resumenMesas(mesas)).toBe('1 ocupadas · 1 libres');
    expect(filtrarMesasMonitoreo(mesas, 'Ocupada')).toHaveLength(1);
    expect(filtrarMesasMonitoreo(mesas, 'Libre')).toHaveLength(1);
    expect(filtrarMesasMonitoreo(mesas, 'Todas')).toHaveLength(2);
  });

  it('refleja Por cobrar cuando la mesa está pendiente de pago', () => {
    const visibles = mesasMonitoreoDe([
      {
        id: 3,
        nombre: 'Mesa 3',
        zonaId: 4,
        zona: 'Terraza',
        activa: true,
        estadoOp: 'Por cobrar',
        atencion: null,
        mesero: null,
        tiempo: null,
      },
    ]);
    expect(visibles[0].estado).toBe('Por cobrar');
    expect(filtrarMesasMonitoreo(visibles, 'Por cobrar')).toHaveLength(1);
  });

  it('muestra mesas activas del salón sin mesero ni pedido', () => {
    const visibles = mesasMonitoreoDe([
      {
        id: 1,
        nombre: 'Mesa 1',
        zonaId: 4,
        zona: 'Salón',
        activa: true,
        estadoOp: 'Libre',
        atencion: null,
        mesero: null,
        tiempo: null,
      },
      {
        id: 2,
        nombre: 'Mesa 2',
        zonaId: 4,
        zona: 'Salón',
        activa: false,
        estadoOp: 'Libre',
        atencion: null,
        mesero: null,
        tiempo: null,
      },
    ]);
    expect(visibles).toHaveLength(1);
    expect(visibles[0].nombre).toBe('Mesa 1');
    expect(visibles[0].mesero).toBeNull();
    expect(visibles[0].total).toBeNull();
  });
});
