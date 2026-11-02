import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { AtencionSalon } from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';
import { MESERO_ROUTES } from '../mesero.routes';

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
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { ...rutaMesa, path: 'mesero/mesa/:mesaId' },
          { path: 'mesero', component: PaginaVacia },
          { path: 'login', component: PaginaVacia },
        ]),
        {
          provide: MeseroSalon,
          useValue: {
            aviso: signal(null),
            guardando: signal(false),
            enviando: signal(false),
            carta: signal(null),
            abrirMesa: () => apertura,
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
