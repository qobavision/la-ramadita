import {
  coincidePlato,
  estadoListaPedido,
  etiquetaListaPedido,
  haceMinutos,
  minutosPedido,
  numeroMesa,
  pendientesDeEnvio,
  resumenPorComensal,
  resumenProductos,
  tonoListaPedido,
  totalDe,
  vistaDeMesa,
} from './mesero.models';

describe('mesero.models', () => {
  it('muestra el número de mesa con ceros y conserva la zona aparte', () => {
    expect(numeroMesa(5)).toBe('05');
    expect(numeroMesa('5')).toBe('05');
    expect(numeroMesa('12')).toBe('12');
  });

  it('encuentra platos aunque falten tildes', () => {
    expect(coincidePlato({ nombre: 'Papa a la huancaína' }, 'huancaina')).toBe(true);
    expect(coincidePlato({ nombre: 'Ceviche' }, 'cevi')).toBe(true);
    expect(coincidePlato({ nombre: 'Ceviche' }, 'lomo')).toBe(false);
  });

  it('suma la cuenta sin platos anulados y agrupa por persona', () => {
    const lineas = [
      linea(1, 13, 'BORRADOR'),
      linea(1, 4, 'EN_COCINA'),
      linea(2, 22, 'EN_COCINA'),
      linea(2, 16, 'ANULADO'),
    ];
    expect(totalDe(lineas)).toBe(39);
    expect(pendientesDeEnvio(lineas)).toBe(1);
    const grupos = resumenPorComensal(lineas);
    expect(grupos.length).toBe(2);
    expect(grupos[0].total).toBe(17);
    expect(grupos[1].total).toBe(22);
  });

  it('pinta Esperando pedido mientras cocina trabaja y Por cobrar al confirmar Pedido listo', () => {
    expect(vistaDeMesa({ estado: 'LIBRE' }, [])).toBe('libre');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [])).toBe('ocupada');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'BORRADOR')])).toBe('ocupada');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'EN_COCINA')])).toBe('esperando');
    expect(vistaDeMesa({ estado: 'CUENTA' }, [linea(1, 16, 'EN_COCINA')])).toBe('esperando');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'PREPARADO')])).toBe('cuenta');
    expect(vistaDeMesa({ estado: 'CUENTA' }, [linea(1, 13, 'PREPARADO')])).toBe('cuenta');
  });

  it('muestra solo estados de cocina que existen, sin pagado inventado', () => {
    expect(estadoListaPedido([linea(1, 13, 'BORRADOR')])).toBe('sin-enviar');
    expect(estadoListaPedido([linea(1, 13, 'EN_COCINA')])).toBe('cocina');
    expect(estadoListaPedido([linea(1, 13, 'PREPARADO')])).toBe('listo');
    expect(etiquetaListaPedido('sin-enviar')).toBe('Sin enviar');
    expect(etiquetaListaPedido('cocina')).toBe('En cocina');
    expect(etiquetaListaPedido('listo')).toBe('Listo');
    expect(tonoListaPedido('cocina')).toBe('cocina');
    expect(tonoListaPedido('listo')).toBe('listo');
    expect(resumenProductos([{ ...linea(1, 13, 'EN_COCINA'), nombre: 'Ceviche', cantidad: 2 }])).toBe('2× Ceviche');
  });

  it('muestra minutos transcurridos, no la hora del pedido', () => {
    const inicio = Date.parse('2026-10-21T18:00:00-05:00');
    expect(minutosPedido(inicio, inicio)).toBe('ahora');
    expect(minutosPedido(inicio, inicio + 59_000)).toBe('ahora');
    expect(minutosPedido(inicio, inicio + 60_000)).toBe('1 min');
    expect(minutosPedido(inicio, inicio + 18 * 60_000)).toBe('18 min');
    expect(haceMinutos(inicio, inicio)).toBe('ahora');
    expect(haceMinutos(inicio, inicio + 3 * 60_000)).toBe('hace 3 min');
  });

  it('mantiene En preparación aunque todos los platos tengan check hasta confirmar Pedido listo', () => {
    const check = { ...linea(1, 13, 'PREPARADO'), pedidoConfirmado: false };
    expect(estadoListaPedido([check])).toBe('preparacion');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [check])).toBe('esperando');
    expect(estadoListaPedido([{ ...check, pedidoConfirmado: true }])).toBe('listo');
  });
});

function linea(comensal: number, precio: number, estado: 'BORRADOR' | 'EN_COCINA' | 'ANULADO' | 'PREPARADO') {
  return {
    id: `${comensal}-${precio}-${estado}`,
    atencionId: 15,
    pedidoId: estado === 'BORRADOR' ? null : 1,
    productoId: 11,
    entradaProductoId: null,
    comensal,
    nombre: 'Plato',
    detalle: '',
    precio,
    cantidad: 1,
    observacion: '',
    estado,
  };
}
