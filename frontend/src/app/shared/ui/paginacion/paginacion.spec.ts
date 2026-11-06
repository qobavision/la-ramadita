import { marcasDePagina, paginaValida, recortePagina, tamanoPaginaDe } from './paginacion';

describe('paginacion', () => {
  it('en el celular usa un tope fijo de 8', () => {
    expect(tamanoPaginaDe(390, 800)).toBe(8);
    expect(tamanoPaginaDe(767, 1200)).toBe(8);
  });

  it('en tablet y desktop llena el alto disponible, con tope', () => {
    expect(tamanoPaginaDe(1024, 800)).toBe(8);
    expect(tamanoPaginaDe(900, 500)).toBe(6);
    expect(tamanoPaginaDe(1440, 1400)).toBe(14);
  });

  it('no deja la página fuera del total', () => {
    expect(paginaValida(4, 10, 8)).toBe(2);
    expect(paginaValida(0, 3, 8)).toBe(1);
    expect(paginaValida(1, 0, 8)).toBe(1);
  });

  it('recorta solo la página pedida', () => {
    expect(recortePagina([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
  });

  it('abre huecos cuando hay muchas páginas', () => {
    expect(marcasDePagina(5, 12)).toEqual([1, '…', 4, 5, 6, '…', 12]);
    expect(marcasDePagina(1, 3)).toEqual([1, 2, 3]);
  });
});
