import {
  coincidePlato,
  claveMesa,
  estadoListaPedido,
  etiquetaListaPedido,
  haceMinutos,
  minutosPedido,
  pendientesDeEnvio,
  resumenPorComensal,
  resumenProductos,
  tonoListaPedido,
  totalDe,
  vistaDeMesa,
} from './mesero.models';

describe('mesero.models', () => {
  it('identifica la mesa por piso y número, sin mezclar pisos', () => {
    expect(claveMesa(1, 5)).toBe('1-5');
    expect(claveMesa(2, 5)).not.toBe(claveMesa(1, 5));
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

  it('pinta la mesa según lo que falta entregar, no según un estado Tomando pedido', () => {
    expect(vistaDeMesa({ estado: 'LIBRE' }, [])).toBe('libre');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [])).toBe('ocupada');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'BORRADOR')])).toBe('ocupada');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'EN_COCINA')])).toBe('esperando');
    expect(vistaDeMesa({ estado: 'CUENTA' }, [linea(1, 16, 'EN_COCINA')])).toBe('esperando');
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'EN_COCINA'), linea(1, 22, 'PREPARADO')])).toBe(
      'esperando',
    );
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'BORRADOR'), linea(1, 22, 'PREPARADO')])).toBe(
      'esperando',
    );
    expect(vistaDeMesa({ estado: 'OCUPADA' }, [linea(1, 13, 'PREPARADO')])).toBe('cuenta');
    expect(vistaDeMesa({ estado: 'CUENTA' }, [linea(1, 16, 'PREPARADO')])).toBe('cuenta');
  });

  it('junta cocina y pago en un solo chip, sin ocultar ninguno', () => {
    expect(estadoListaPedido([linea(1, 13, 'EN_COCINA')], false)).toBe('cocina-sin-pagar');
    expect(estadoListaPedido([linea(1, 13, 'PREPARADO')], false)).toBe('listo-sin-pagar');
    expect(estadoListaPedido([linea(1, 13, 'EN_COCINA')], true)).toBe('cocina-pagado');
    expect(estadoListaPedido([linea(1, 13, 'PREPARADO')], true)).toBe('listo-pagado');
    expect(etiquetaListaPedido('cocina-sin-pagar')).toBe('En cocina · sin pagar');
    expect(etiquetaListaPedido('listo-sin-pagar')).toBe('Listo · sin pagar');
    expect(etiquetaListaPedido('cocina-pagado')).toBe('En cocina · pagado');
    expect(etiquetaListaPedido('listo-pagado')).toBe('Listo · pagado');
    expect(tonoListaPedido('cocina-sin-pagar')).toBe('cocina');
    expect(tonoListaPedido('cocina-pagado')).toBe('cocina');
    expect(tonoListaPedido('listo-sin-pagar')).toBe('cobrar');
    expect(tonoListaPedido('listo-pagado')).toBe('pagado');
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
});

function linea(comensal: number, precio: number, estado: 'BORRADOR' | 'EN_COCINA' | 'ANULADO' | 'PREPARADO') {
  return {
    id: `${comensal}-${precio}-${estado}`,
    atencionId: 'a',
    comensal,
    nombre: 'Plato',
    detalle: '',
    precio,
    cantidad: 1,
    observacion: '',
    estado,
  };
}
