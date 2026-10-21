import { CategoriaMesero, PlatoCarta } from './mesero.models';

/**
 * Precio único del menú criollo (entrada + segundo).
 * descuentoSinEntrada lo definirá el supervisor: 0, 1, 2…
 */
export const MENU_CRIOLLO = {
  precio: 13,
  descuentoSinEntrada: 1,
} as const;

export const PRECIO_CRIOLLO = MENU_CRIOLLO.precio;

/** Precio único del menú ejecutivo. */
export const PRECIO_EJECUTIVO = 16;

export const ID_SIN_ENTRADA = 'e-sin';

export function precioCriollo(conEntrada: boolean): number {
  const descuento = Math.max(0, MENU_CRIOLLO.descuentoSinEntrada);
  return conEntrada ? MENU_CRIOLLO.precio : MENU_CRIOLLO.precio - descuento;
}

export const SIN_ENTRADA_CRIOLLO: PlatoCarta = {
  id: ID_SIN_ENTRADA,
  nombre: 'Sin entrada',
  precio: precioCriollo(false),
};

export const ENTRADAS_CRIOLLO: readonly PlatoCarta[] = [
  { id: 'e-huancaina', nombre: 'Papa a la huancaína', precio: 0, imagen: '/carta/huancaina.jpg' },
  { id: 'e-sopa', nombre: 'Sopa del día', precio: 0, imagen: '/carta/sopa.jpg' },
  { id: 'e-ensalada', nombre: 'Ensalada criolla', precio: 0, imagen: '/carta/ensalada.jpg' },
  { id: 'e-tequenos', nombre: 'Tequeños', precio: 0, imagen: '/carta/tequenos.jpg' },
];

export const SEGUNDOS_CRIOLLO: readonly PlatoCarta[] = [
  { id: 's-arroz-pollo', nombre: 'Arroz con pollo', precio: PRECIO_CRIOLLO, imagen: '/carta/arroz-pollo.jpg' },
  { id: 's-caucao', nombre: 'Cau cau', precio: PRECIO_CRIOLLO, imagen: '/carta/caucao.jpg' },
  { id: 's-lomo', nombre: 'Lomo saltado', precio: PRECIO_CRIOLLO, imagen: '/carta/lomo.jpg' },
  { id: 's-aji', nombre: 'Ají de gallina', precio: PRECIO_CRIOLLO, imagen: '/carta/aji.jpg' },
  { id: 's-tallarin', nombre: 'Tallarín saltado', precio: PRECIO_CRIOLLO, imagen: '/carta/tallarin-saltado.jpg' },
  { id: 's-seco', nombre: 'Seco de res', precio: PRECIO_CRIOLLO, imagen: '/carta/seco.jpg' },
];

export const PLATOS_EJECUTIVO: readonly PlatoCarta[] = [
  { id: 'x-lomo', nombre: 'Lomo saltado', precio: PRECIO_EJECUTIVO, imagen: '/carta/lomo.jpg' },
  { id: 'x-pollo', nombre: 'Pollo a la plancha', precio: PRECIO_EJECUTIVO, imagen: '/carta/pollo-plancha.jpg' },
  { id: 'x-aji', nombre: 'Ají de gallina', precio: PRECIO_EJECUTIVO, imagen: '/carta/aji.jpg' },
  { id: 'x-tallarin', nombre: 'Tallarín verde con bistec', precio: PRECIO_EJECUTIVO, imagen: '/carta/tallarin-verde.jpg' },
];

export const PLATOS_MARINOS: readonly PlatoCarta[] = [
  { id: 'm-ceviche', nombre: 'Ceviche', precio: 22, imagen: '/carta/ceviche.jpg' },
  { id: 'm-chicharron', nombre: 'Chicharrón de pescado', precio: 24, imagen: '/carta/chicharron.jpg' },
  { id: 'm-arroz', nombre: 'Arroz con mariscos', precio: 26, imagen: '/carta/arroz-mariscos.jpg' },
  { id: 'm-jalea', nombre: 'Jalea mixta', precio: 28, agotado: true, imagen: '/carta/jalea.jpg' },
];

export const BEBIDAS: readonly PlatoCarta[] = [
  { id: 'b-inca', nombre: 'Inca Kola personal', precio: 4, imagen: '/carta/inca.jpg' },
  { id: 'b-coca', nombre: 'Coca-Cola personal', precio: 4, imagen: '/carta/coca.jpg' },
  { id: 'b-chicha', nombre: 'Chicha morada', precio: 5, imagen: '/carta/chicha.jpg' },
  { id: 'b-agua', nombre: 'Agua San Luis', precio: 3, imagen: '/carta/agua.jpg' },
  { id: 'b-inca-litro', nombre: 'Inca Kola 1 L', precio: 8, imagen: '/carta/inca-litro.jpg' },
];

export const CATEGORIAS: readonly { id: CategoriaMesero; etiqueta: string }[] = [
  { id: 'criollo', etiqueta: 'Criollo' },
  { id: 'ejecutivo', etiqueta: 'Ejecutivo' },
  { id: 'marino', etiqueta: 'Marinos' },
  { id: 'bebidas', etiqueta: 'Bebidas' },
];

export const ETIQUETA_CATEGORIA: Record<CategoriaMesero, string> = {
  criollo: 'Menú criollo',
  ejecutivo: 'Menú ejecutivo',
  marino: 'Platos marinos',
  bebidas: 'Bebidas',
};

export function esSinEntrada(plato: Pick<PlatoCarta, 'id'>): boolean {
  return plato.id === ID_SIN_ENTRADA;
}

export function platosDe(categoria: CategoriaMesero): readonly PlatoCarta[] {
  switch (categoria) {
    case 'criollo':
      return SEGUNDOS_CRIOLLO;
    case 'ejecutivo':
      return PLATOS_EJECUTIVO;
    case 'marino':
      return PLATOS_MARINOS;
    case 'bebidas':
      return BEBIDAS;
  }
}
