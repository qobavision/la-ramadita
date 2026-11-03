import { CartaDia } from '../../supervision/datos/supervision.models';
import { entradasCriollo, platosDe, platosSeleccionables, precioMenuCriollo, precioMenuEjecutivo } from './mesero.carta';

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
