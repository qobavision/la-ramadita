import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Rol } from '../../../auth/auth.models';
import { TurnosService } from '../../../turnos/turnos.service';
import { horariosBaseIniciales, turnoInicial } from '../datos/supervision.mocks';
import { PersonalTurno } from '../datos/supervision.models';
import { SupervisionTurnos } from './supervision-turnos';

describe('Acciones del personal del turno', () => {
  const personal: PersonalTurno[] = [
    { id: 7, empleado: 'Rosa Huamán', username: 'rosa.huaman', rolPermanente: 'SUPERVISOR', funcionActual: 'SUPERVISOR', horaIngreso: '07:00', estado: 'En turno' },
    { id: 2, empleado: 'Luis Torres', username: 'mesero.uno', rolPermanente: 'MESERO', funcionActual: 'MESERO', horaIngreso: '07:01', estado: 'En turno' },
    { id: 1, empleado: 'Administrador', username: 'admin', rolPermanente: 'ADMINISTRADOR', funcionActual: 'ADMINISTRADOR', horaIngreso: '07:02', estado: 'En turno' },
  ];

  function iniciar(id: number, rol: Rol) {
    TestBed.configureTestingModule({
      imports: [SupervisionTurnos],
      providers: [
        { provide: AuthService, useValue: { usuario: signal({ id, rol }) } },
        {
          provide: TurnosService,
          useValue: {
            horarios: signal(horariosBaseIniciales()),
            turno: signal({ ...turnoInicial(), id: 9, estado: 'ACTIVO' }),
            personal: signal(personal),
            cargarHorarios: () => of(horariosBaseIniciales()),
            cargarTurno: () => of(turnoInicial()),
            cargarPersonal: () => of(personal),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SupervisionTurnos);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function comprobarAcciones(elemento: HTMLElement, username: string, cantidad: number) {
    for (const selector of ['.lr-tabla-marco--escritorio tbody tr', '.lr-tarjetas-listado article']) {
      const fila = [...elemento.querySelectorAll(selector)].find((p) => p.textContent?.includes(username));
      expect(fila).toBeDefined();
      expect(fila!.querySelectorAll('button.lr-accion')).toHaveLength(cantidad);
    }
  }

  it('el supervisor ve su propia fila sin acciones y conserva la protección del administrador', () => {
    const elemento = iniciar(7, 'SUPERVISOR');
    comprobarAcciones(elemento, 'rosa.huaman', 0);
    comprobarAcciones(elemento, 'admin', 0);
    comprobarAcciones(elemento, 'mesero.uno', 2);
  });

  it('el administrador tampoco ve acciones en su propia fila y puede gestionar a otros', () => {
    const elemento = iniciar(1, 'ADMINISTRADOR');
    comprobarAcciones(elemento, 'admin', 0);
    comprobarAcciones(elemento, 'rosa.huaman', 2);
    comprobarAcciones(elemento, 'mesero.uno', 2);
  });
});
