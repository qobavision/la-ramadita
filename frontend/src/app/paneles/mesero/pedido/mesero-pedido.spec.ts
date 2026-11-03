import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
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
            carta: signal(null),
            abrirAtencion: () => of(atencion),
            atencionDe: () => atencion,
            lineasDe: () => lineas(),
            resumenDe: () => [],
            anular,
            avisar: vi.fn(),
          },
        },
      ],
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
