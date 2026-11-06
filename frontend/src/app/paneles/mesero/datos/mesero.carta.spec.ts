import { CartaDia } from '../../supervision/datos/supervision.models';
import { categoriasDe, entradasCriollo, platosDe, platosSeleccionables, precioMenuCriollo, precioMenuEjecutivo } from './mesero.carta';

describe('carta vigente del mesero', () => {
  const carta = cartaPrueba();

  it('toma el precio conjunto del menú criollo', () => {
    expect(precioMenuCriollo(carta)).toBe(18);
  });

  it('no ofrece agotados como seleccionables', () => {
    expect(platosSeleccionables(carta, 'marino').map((p) => p.nombre)).toEqual(['Ceviche']);
    expect(platosSeleccionables(carta, 'marino').every((p) => !p.agotado)).toBe(true);
  });

  it('lista las entradas reales de la carta', () => {
    expect(entradasCriollo(carta).map((p) => p.id)).toEqual([21]);
  });

  it('en ejecutivo no ofrece el producto de precio del menú', () => {
    expect(platosDe(carta, 'ejecutivo').map((p) => p.nombre)).toEqual(['Lomo saltado']);
    expect(precioMenuEjecutivo(carta)).toBe(18);
  });

  it('conserva los apartados de Restaurante al cargar su carta', () => {
    const restaurante = { ...carta, detalles: [...carta.detalles, detalle(40, 'Agua', 'BEBIDA', 4, 'DISPONIBLE')] };
    expect(categoriasDe(restaurante).map((c) => c.etiqueta)).toEqual(['Criollo', 'Ejecutivo', 'Marinos', 'Bebidas']);
  });

  it('ofrece la comida de Pollería en sus apartados con sus precios de carta', () => {
    const polleria: CartaDia = {
      ...carta,
      unidad: 'Pollería',
      detalles: [
        detalle(41, '1/4 de pollo', 'BRASA', 22, 'DISPONIBLE'),
        detalle(42, 'Chaufa', 'CHIFA', 18, 'DISPONIBLE'),
        detalle(43, 'Familiar', 'COMBO', 65, 'DISPONIBLE'),
        detalle(44, 'Agua', 'BEBIDA', 4, 'DISPONIBLE'),
      ],
    };
    expect(categoriasDe(polleria).map((c) => c.etiqueta)).toEqual(['Brasa', 'Chifa', 'Combos', 'Bebidas']);
    expect(platosDe(polleria, 'brasa')).toEqual([{ id: 41, nombre: '1/4 de pollo', precio: 22, agotado: false }]);
    expect(platosDe(polleria, 'chifa')).toEqual([{ id: 42, nombre: 'Chaufa', precio: 18, agotado: false }]);
    expect(platosDe(polleria, 'combos')).toEqual([{ id: 43, nombre: 'Familiar', precio: 65, agotado: false }]);
  });

  it('una carta vacía de Pollería conserva sus apartados', () => {
    expect(categoriasDe({ ...carta, unidad: 'Pollería', detalles: [] }).map((c) => c.etiqueta))
      .toEqual(['Brasa', 'Chifa', 'Combos', 'Bebidas']);
  });

  it('mantiene visible Brasa cuando se agota el plato, sin permitir seleccionarlo', () => {
    const polleria: CartaDia = {
      ...carta,
      unidad: 'Pollería',
      detalles: [detalle(41, '1/4 de pollo', 'BRASA', 22, 'AGOTADO')],
    };
    expect(categoriasDe(polleria).map((c) => c.etiqueta)).toEqual(['Brasa']);
    expect(platosDe(polleria, 'brasa')[0].agotado).toBe(true);
    expect(platosSeleccionables(polleria, 'brasa')).toEqual([]);
  });
});

function cartaPrueba(): CartaDia {
  return {
    id: 1,
    nombre: 'Almuerzo',
    unidad: 'Restaurante',
    fecha: '2026-10-21',
    estado: 'ACTIVA',
    vigente: true,
    detalles: [
      detalle(20, 'Menú criollo', 'MENU_CRIOLLO', 18, 'DISPONIBLE'),
      detalle(21, 'Papa a la huancaína', 'MENU_CRIOLLO_ENTRADA', 0, 'DISPONIBLE'),
      detalle(22, 'Arroz con pollo', 'MENU_CRIOLLO_SEGUNDO', 16, 'DISPONIBLE'),
      detalle(30, 'Menú Ejecutivo', 'MENU_EJECUTIVO', 18, 'DISPONIBLE'),
      detalle(31, 'Lomo saltado', 'MENU_EJECUTIVO', 0, 'DISPONIBLE'),
      detalle(11, 'Ceviche', 'A_LA_CARTA', 30, 'DISPONIBLE'),
      detalle(13, 'Jalea mixta', 'A_LA_CARTA', 28, 'AGOTADO'),
    ],
  };
}

function detalle(
  productoId: number,
  nombre: string,
  seccion: CartaDia['detalles'][number]['seccion'],
  precioEfectivo: number,
  estado: 'DISPONIBLE' | 'AGOTADO',
) {
  return {
    id: productoId,
    productoId,
    nombre,
    seccion,
    precioDia: precioEfectivo,
    precioEfectivo,
    estado,
    componentes: [],
  };
}
