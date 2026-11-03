import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { TurnosService } from '../../../turnos/turnos.service';
import { MeseroSalon as Salon } from '../datos/mesero.salon';
import { AtencionSalon } from '../datos/mesero.models';
import { MeseroSalon } from './mesero-salon';

describe('Reloj de mesas', () => {
  const atencion = signal<AtencionSalon | undefined>(undefined);
  const turno = signal({ estado: 'ACTIVO', unidad: 'Restaurante' });
  beforeEach(() => {
    turno.set({ estado: 'ACTIVO', unidad: 'Restaurante' });
    atencion.set({
      id: 5,
      mesaId: 1,
      paraLlevar: false,
      etiqueta: 'Mesa 01',
      cliente: '',
      codigo: '#005',
      abiertaEn: Date.now() - 30 * 60_000,
      envioCocinaEn: null,
      comensales: 1,
      comensalActivo: 1,
      meseroResponsable: 'Luis',
    });
    const mesas = signal([
      { id: 1, zonaId: 1, zona: 'Salón', numero: '01', estado: 'OCUPADA', atencionId: 5 },
    ]);
    TestBed.configureTestingModule({
      imports: [MeseroSalon],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { usuario: signal(null) } },
        {
          provide: TurnosService,
          useValue: { turno },
        },
        {
          provide: Salon,
          useValue: {
            cargar: () => of(undefined),
            aviso: signal(null),
            zonaId: signal(1),
            zonas: signal([]),
            mesas,
            mesasDeZona: mesas,
            atencionDe: () => atencion(),
            lineasDe: () => [],
            totalDe: () => 0,
          },
        },
      ],
    });
  });
  it('no cuenta desde abrir la atención ni muestra cero minutos antes de enviar', () => {
    const fixture = TestBed.createComponent(MeseroSalon);
    fixture.detectChanges();
    const meta = fixture.nativeElement.querySelector('.ms-mesa__meta').textContent;
    expect(meta).toContain('1 pers.');
    expect(meta).not.toContain('min');
  });
  it('usa el primer envío aunque la atención estuviera abierta desde antes', () => {
    atencion.update((a) => ({ ...a!, envioCocinaEn: Date.now() - 2 * 60_000 }));
    const fixture = TestBed.createComponent(MeseroSalon);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ms-mesa__meta').textContent).toContain('2 min');
  });
  it('muestra sin turno abierto en lugar del salón', () => {
    turno.set({ estado: 'CERRADO', unidad: 'Restaurante' });
    const fixture = TestBed.createComponent(MeseroSalon);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ms-vacio h3').textContent).toContain('Sin turno abierto');
    expect(fixture.nativeElement.querySelector('.ms-salon__local').textContent).toContain('—');
    expect(fixture.nativeElement.querySelector('.ms-kpi')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ms-rejilla')).toBeNull();
  });

  it('no inventa cero personas ni cero minutos para una atención ajena', () => {
    atencion.set(undefined);
    const fixture = TestBed.createComponent(MeseroSalon);
    fixture.detectChanges();
    const meta = fixture.nativeElement.querySelector('.ms-mesa__meta').textContent;
    expect(meta).not.toMatch(/0|pers\.|min/);
  });
});
