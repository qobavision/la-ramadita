import { CartaDia, DetalleCarta, SeccionCarta } from '../../supervision/datos/supervision.models';
import { CategoriaMesero, PlatoCarta } from './mesero.models';

export const ID_SIN_ENTRADA = 0;

export const SIN_ENTRADA_CRIOLLO: PlatoCarta = {
  id: ID_SIN_ENTRADA,
  nombre: 'Sin entrada',
  precio: 0,
};

export const CATEGORIAS: readonly { id: CategoriaMesero; etiqueta: string }[] = [
  { id: 'criollo', etiqueta: 'Criollo' },
  { id: 'ejecutivo', etiqueta: 'Ejecutivo' },
  { id: 'marino', etiqueta: 'Marinos' },
  { id: 'bebidas', etiqueta: 'Bebidas' },
];

const CATEGORIAS_POLLERIA: readonly { id: CategoriaMesero; etiqueta: string }[] = [
  { id: 'brasa', etiqueta: 'Brasa' },
  { id: 'chifa', etiqueta: 'Chifa' },
  { id: 'combos', etiqueta: 'Combos' },
  { id: 'bebidas', etiqueta: 'Bebidas' },
];

export const ETIQUETA_CATEGORIA: Record<CategoriaMesero, string> = {
  criollo: 'Menú criollo',
  ejecutivo: 'Menú ejecutivo',
  marino: 'Platos marinos',
  brasa: 'Platos a la brasa',
  chifa: 'Platos chifa',
  combos: 'Combos',
  bebidas: 'Bebidas',
};

const SECCIONES: Record<CategoriaMesero, readonly SeccionCarta[]> = {
  criollo: ['MENU_CRIOLLO_SEGUNDO'],
  ejecutivo: ['MENU_EJECUTIVO'],
  marino: ['A_LA_CARTA'],
  brasa: ['BRASA'],
  chifa: ['CHIFA'],
  combos: ['COMBO'],
  bebidas: ['BEBIDA', 'EXTRA', 'POSTRE', 'OTRO'],
};

export function esSinEntrada(plato: Pick<PlatoCarta, 'id'>): boolean {
  return plato.id === ID_SIN_ENTRADA;
}

/** Fila de precio del combo, no un plato que el mesero pueda pedir. */
export function esPrecioDeMenu(detalle: Pick<DetalleCarta, 'seccion' | 'nombre'>): boolean {
  if (detalle.seccion === 'MENU_CRIOLLO') {
    return true;
  }
  const nombre = detalle.nombre.trim().toLocaleLowerCase('es');
  return nombre === 'menú ejecutivo' || nombre === 'menu ejecutivo' || nombre === 'menú criollo' || nombre === 'menu criollo';
}

export function detallesDe(carta: CartaDia | null, secciones: readonly SeccionCarta[]): DetalleCarta[] {
  if (!carta) {
    return [];
  }
  return carta.detalles.filter((d) => secciones.includes(d.seccion));
}

export function platoDesdeDetalle(detalle: DetalleCarta): PlatoCarta {
  return {
    id: detalle.productoId,
    nombre: detalle.nombre,
    precio: detalle.precioEfectivo,
    agotado: detalle.estado === 'AGOTADO',
    ...(detalle.imagen ? { imagen: detalle.imagen } : {}),
  };
}

export function entradasCriollo(carta: CartaDia | null): PlatoCarta[] {
  return detallesDe(carta, ['MENU_CRIOLLO_ENTRADA']).map(platoDesdeDetalle);
}

export function platosDe(carta: CartaDia | null, categoria: CategoriaMesero): PlatoCarta[] {
  if (categoria === 'criollo') {
    return detallesDe(carta, ['MENU_CRIOLLO_SEGUNDO']).map(platoDesdeDetalle);
  }
  return detallesDe(carta, SECCIONES[categoria])
    .filter((d) => !esPrecioDeMenu(d))
    .map(platoDesdeDetalle);
}

export function platosSeleccionables(carta: CartaDia | null, categoria: CategoriaMesero): PlatoCarta[] {
  return platosDe(carta, categoria).filter((p) => !p.agotado);
}

export function precioMenuCriollo(carta: CartaDia | null): number {
  const menu = carta?.detalles.find((d) => d.seccion === 'MENU_CRIOLLO' && d.estado === 'DISPONIBLE');
  return menu?.precioEfectivo ?? 0;
}

export function precioMenuEjecutivo(carta: CartaDia | null): number {
  const menu = carta?.detalles.find(
    (d) => d.seccion === 'MENU_EJECUTIVO' && d.estado === 'DISPONIBLE' && esPrecioDeMenu(d),
  );
  return menu?.precioEfectivo ?? 0;
}

export function categoriasDe(carta: CartaDia | null): readonly { id: CategoriaMesero; etiqueta: string }[] {
  if (!carta) {
    return CATEGORIAS;
  }
  const categorias = carta.unidad === 'Pollería' ? CATEGORIAS_POLLERIA : CATEGORIAS;
  const visibles = categorias.filter((cat) => {
    if (cat.id === 'criollo') {
      return entradasCriollo(carta).length > 0 || platosDe(carta, 'criollo').length > 0;
    }
    return platosDe(carta, cat.id).length > 0;
  });
  return visibles.length > 0 ? visibles : categorias;
}
