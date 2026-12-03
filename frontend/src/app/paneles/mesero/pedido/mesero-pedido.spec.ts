import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CartaDia } from '../../supervision/datos/supervision.models';
import { AtencionSalon, LineaPedido } from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';
import { MeseroPedido } from './mesero-pedido';

describe('MeseroPedido en celular', () => {
  const atencion: AtencionSalon = {
    id: 15,
    mesaId: 5,
    paraLlevar: false,
    etiqueta: 'Mesa 05',
    cliente: '',
    codigo: '#015',
    abiertaEn: Date.now(),
    comensales: 1,
    comensalActivo: 1,
    meseroResponsable: 'Luis',
  };
  let lineas: ReturnType<typeof signal<LineaPedido[]>>;
  let anular: ReturnType<typeof vi.fn>;
  let carta: ReturnType<typeof signal<CartaDia | null>>;
  let agregarPlato: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    lineas = signal<LineaPedido[]>([
      {
        id: 'p-9',
        atencionId: 15,
        pedidoId: 2,
        productoId: 11,
        entradaProductoId: null,
        comensal: 1,
        nombre: 'Lomo saltado',
        detalle: '',
        precio: 26,
        cantidad: 1,
        observacion: '',
        estado: 'EN_COCINA',
      },
    ]);
    anular = vi.fn();
    carta = signal<CartaDia | null>(null);
    agregarPlato = vi.fn();
    TestBed.configureTestingModule({
      imports: [MeseroPedido],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '15' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '15' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        {
          provide: MeseroSalon,
          useValue: {
            aviso: signal(null),
            guardando: signal(false),
            enviando: signal(false),
            carta,
            abrirAtencion: () => of(atencion),
            atencionDe: () => atencion,
            lineasDe: () => lineas(),
            resumenDe: () => [],
            anular,
            agregarPlato,
            avisar: vi.fn(),
          },
        },
      ],
    });
  });

  it('permite elegir y añadir Brasa, Chifa y Combos desde la carta de Pollería', () => {
    carta.set({
      id: 2,
      nombre: 'Carta Pollería',
      unidad: 'Pollería',
      fecha: '2026-11-06',
      estado: 'ACTIVA',
      vigente: true,
      detalles: [
        { id: 41, productoId: 41, nombre: '1/4 de pollo', seccion: 'BRASA', precioDia: 22, precioEfectivo: 22, estado: 'DISPONIBLE', componentes: [] },
        { id: 42, productoId: 42, nombre: 'Chaufa', seccion: 'CHIFA', precioDia: 18, precioEfectivo: 18, estado: 'DISPONIBLE', componentes: [] },
        { id: 43, productoId: 43, nombre: 'Familiar', seccion: 'COMBO', precioDia: 65, precioEfectivo: 65, estado: 'DISPONIBLE', componentes: [] },
        { id: 44, productoId: 44, nombre: 'Agua', seccion: 'BEBIDA', precioDia: 4, precioEfectivo: 4, estado: 'DISPONIBLE', componentes: [] },
      ],
    });
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    const botones = Array.from(elemento.querySelectorAll<HTMLButtonElement>('.ms-cat'));
    expect(botones.map((b) => b.textContent?.trim())).toEqual(['Brasa', 'Chifa', 'Combos', 'Bebidas']);

    const esperados = [
      { titulo: 'Platos a la brasa', id: 41, nombre: '1/4 de pollo', precio: 22 },
      { titulo: 'Platos chifa', id: 42, nombre: 'Chaufa', precio: 18 },
      { titulo: 'Combos', id: 43, nombre: 'Familiar', precio: 65 },
      { titulo: 'Bebidas', id: 44, nombre: 'Agua', precio: 4 },
    ];
    esperados.forEach((esperado, i) => {
      botones[i].click();
      fixture.detectChanges();
      expect(elemento.querySelector('.ms-lista__nombre h2')?.textContent).toBe(esperado.titulo);
      expect(elemento.querySelector('.ms-plato h3')?.textContent).toBe(esperado.nombre);
      expect(elemento.querySelector('.ms-plato__pie')?.textContent).toContain(`S/ ${esperado.precio.toFixed(2)}`);
      elemento.querySelector<HTMLButtonElement>('.ms-plato__mas')!.click();
      expect(agregarPlato).toHaveBeenLastCalledWith(
        15,
        { id: esperado.id, nombre: esperado.nombre, precio: esperado.precio, agotado: false },
        esperado.titulo,
      );
    });
  });

  it('pide confirmación antes de cancelar una línea enviada pendiente', () => {
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    elemento.querySelector<HTMLButtonElement>('.ms-barra__cuenta')!.click();
    fixture.detectChanges();
    elemento.querySelector<HTMLButtonElement>('.ms-item__boton--peligro')!.click();
    fixture.detectChanges();
    expect(anular).not.toHaveBeenCalled();
    expect(elemento.querySelector('.ms-confirma')?.textContent).toContain('¿Anular Lomo saltado?');
    elemento.querySelector<HTMLButtonElement>('.ms-confirma__si')!.click();
    expect(anular).toHaveBeenCalledWith('p-9');
  });

  it('no muestra anulación normal para un plato preparado', () => {
    lineas.update((items) => items.map((l) => ({ ...l, estado: 'PREPARADO' })));
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    elemento.querySelector<HTMLButtonElement>('.ms-barra__cuenta')!.click();
    fixture.detectChanges();
    expect(elemento.querySelector('.ms-item__boton--peligro')).toBeNull();
    expect(elemento.textContent).toContain('Listo');
  });

  it.each(['EN_PREPARACION', 'PREPARADO'] as const)('mantiene Anular para una bebida en %s antes de confirmar el pedido completo', (estado) => {
    lineas.update((items) => items.map((l) => ({ ...l, nombre: 'Limonada frozen', bebida: true, estado, pedidoConfirmado: false })));
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    elemento.querySelector<HTMLButtonElement>('.ms-barra__cuenta')!.click();
    fixture.detectChanges();
    const boton = elemento.querySelector<HTMLButtonElement>('.ms-item__boton--peligro')!;
    expect(boton.textContent).toBe('Anular');
    boton.click();
    fixture.detectChanges();
    expect(anular).not.toHaveBeenCalled();
    expect(elemento.querySelector('.ms-confirma')?.textContent).toContain('¿Anular Limonada frozen?');
    elemento.querySelector<HTMLButtonElement>('.ms-confirma__si')!.click();
    expect(anular).toHaveBeenCalledWith('p-9');
  });

  it('oculta Anular para la bebida al confirmar el pedido completo', () => {
    lineas.update((items) => items.map((l) => ({ ...l, nombre: 'Limonada frozen', bebida: true, estado: 'PREPARADO', pedidoConfirmado: true })));
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    elemento.querySelector<HTMLButtonElement>('.ms-barra__cuenta')!.click();
    fixture.detectChanges();
    expect(elemento.querySelector('.ms-item__boton--peligro')).toBeNull();
    expect(elemento.textContent).toContain('Listo');
  });

  it('retira Anular y muestra En preparación cuando cocina inicia el envío', () => {
    const fixture = TestBed.createComponent(MeseroPedido);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    elemento.querySelector<HTMLButtonElement>('.ms-barra__cuenta')!.click();
    fixture.detectChanges();
    expect(elemento.querySelector('.ms-item__boton--peligro')).not.toBeNull();
    lineas.update((items) => items.map((l) => ({ ...l, estado: 'EN_PREPARACION' })));
    fixture.detectChanges();
    expect(elemento.querySelector('.ms-item__boton--peligro')).toBeNull();
    expect(elemento.textContent).toContain('En preparación');
    expect(anular).not.toHaveBeenCalled();
  });
});
