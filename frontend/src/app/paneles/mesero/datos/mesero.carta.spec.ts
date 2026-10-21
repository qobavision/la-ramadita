import { MENU_CRIOLLO, precioCriollo } from './mesero.carta';

describe('carta criolla', () => {
  it('el menú sin entrada usa el descuento configurado, que puede ser cero', () => {
    expect(precioCriollo(true)).toBe(MENU_CRIOLLO.precio);
    expect(precioCriollo(false)).toBe(MENU_CRIOLLO.precio - MENU_CRIOLLO.descuentoSinEntrada);
  });
});
