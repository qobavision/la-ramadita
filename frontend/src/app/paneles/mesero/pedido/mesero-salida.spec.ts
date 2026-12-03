import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { TurnosService } from '../../../turnos/turnos.service';
import { AtencionSalon } from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';
import { MESERO_ROUTES } from '../mesero.routes';
import { MeseroPedidos } from '../pedidos/mesero-pedidos';

@Component({ template: '' })
class PaginaVacia {}

describe('Navegación al salir de la mesa', () => {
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
  let apertura: Subject<AtencionSalon>;
  let salida: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    apertura = new Subject<AtencionSalon>();
    salida = vi.fn(() => of(true));
    // Usa el guard de la ruta real, sin cargar los otros paneles.
    const rutaMesa = MESERO_ROUTES[0].children!.find((r) => r.path === 'mesa/:mesaId')!;
    const rutaLlevar = MESERO_ROUTES[0].children!.find((r) => r.path === 'llevar/:id')!;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { ...rutaMesa, path: 'mesero/mesa/:mesaId' },
          { ...rutaLlevar, path: 'mesero/llevar/:id' },
          { path: 'mesero/llevar', component: MeseroPedidos },
          { path: 'mesero', component: PaginaVacia },
          { path: 'login', component: PaginaVacia },
        ]),
        {
          provide: TurnosService,
          useValue: { turno: signal({ unidad: 'Restaurante', estado: 'ACTIVO' }) },
        },
        {
          provide: MeseroSalon,
          useValue: {
            aviso: signal(null),
            guardando: signal(false),
            enviando: signal(false),
            carta: signal(null),
            atenciones: signal([atencion]),
            mesas: signal([{ id: 5, numero: '5', zona: 'Sala Principal' }]),
            cargar: () => of(undefined),
            abrirMesa: () => apertura,
            abrirAtencion: () => apertura,
            atencionDe: () => atencion,
            lineasDe: () => [],
            resumenDe: () => [],
            salirDeMesa: salida,
          },
        },
      ],
    });
  });

  it('el enlace volver ejecuta la salida antes de abrir el listado', async () => {
    const harness = await RouterTestingHarness.create('/mesero/mesa/5');
    apertura.next(atencion);
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>('[aria-label="Volver al salón"]')!
      .click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/mesero'));
    expect(salida).toHaveBeenCalledWith(15);
  });

  it('volver antes de terminar de abrir la mesa espera y no deja una atención vacía abandonada', async () => {
    const harness = await RouterTestingHarness.create('/mesero/mesa/5');
    const navegar = harness.navigateByUrl('/mesero');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(salida).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/mesero/mesa/5');
    apertura.next(atencion);
    await navegar;
    expect(salida).toHaveBeenCalledWith(15);
  });

  it('abrir una mesa desde Pedidos conserva el origen y la flecha vuelve a la lista', async () => {
    const harness = await RouterTestingHarness.create('/mesero/llevar');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('.ms-ficha')!.click();
    await vi.waitFor(() =>
      expect(TestBed.inject(Router).url).toBe('/mesero/mesa/5?origen=pedidos'),
    );
    apertura.next(atencion);
    harness.detectChanges();
    harness
      .routeNativeElement!.querySelector<HTMLAnchorElement>('[aria-label="Volver a pedidos"]')!
      .click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/mesero/llevar'));
    expect(salida).toHaveBeenCalledWith(15);
  });

  it.each(['/mesero/mesa/5?origen=pedidos', '/mesero/llevar/15'])(
    'al abrir directamente %s conserva el regreso a Pedidos',
    async (ruta) => {
      const harness = await RouterTestingHarness.create(ruta);
      apertura.next(atencion);
      harness.detectChanges();
      harness
        .routeNativeElement!.querySelector<HTMLAnchorElement>('[aria-label="Volver a pedidos"]')!
        .click();
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/mesero/llevar'));
    },
  );

  it('salir del pedido para llevar también comprueba la atención sin consumo', async () => {
    const harness = await RouterTestingHarness.create('/mesero/llevar/15');
    apertura.next({ ...atencion, paraLlevar: true, mesaId: null });
    await harness.navigateByUrl('/mesero/llevar');
    expect(salida).toHaveBeenCalledWith(15);
  });

  it('espera la apertura del pedido para llevar antes de comprobar la salida', async () => {
    const harness = await RouterTestingHarness.create('/mesero/llevar/15');
    const navegar = harness.navigateByUrl('/mesero/llevar');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(salida).not.toHaveBeenCalled();
    apertura.next({ ...atencion, paraLlevar: true, mesaId: null });
    await navegar;
    expect(salida).toHaveBeenCalledWith(15);
  });

  it('destruir el pedido para llevar como en una recarga no solicita cerrar', async () => {
    await RouterTestingHarness.create('/mesero/llevar/15');
    apertura.next({ ...atencion, paraLlevar: true, mesaId: null });
    TestBed.resetTestingModule();
    expect(salida).not.toHaveBeenCalled();
  });

  it('destruir la vista como en una recarga no solicita liberar', async () => {
    await RouterTestingHarness.create('/mesero/mesa/5');
    apertura.next(atencion);
    TestBed.resetTestingModule();
    expect(salida).not.toHaveBeenCalled();
  });

  it('la salida a login no queda bloqueada por una sesión expirada', async () => {
    const harness = await RouterTestingHarness.create('/mesero/mesa/5');
    apertura.next(atencion);
    await harness.navigateByUrl('/login');
    expect(salida).not.toHaveBeenCalled();
  });
});
