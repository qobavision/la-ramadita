import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { interval } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Icono } from '../../../shared/ui/icono/icono';
import { TurnosService } from '../../../turnos/turnos.service';
import {
  MesaSalon,
  VistaMesa,
  etiquetaVistaMesa,
  formatoSoles,
  minutosDesde,
  vistaDeMesa,
} from '../datos/mesero.models';
import { MeseroSalon as Salon } from '../datos/mesero.salon';

@Component({
  selector: 'app-mesero-salon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  templateUrl: './mesero-salon.html',
})
export class MeseroSalon {
  private readonly salon = inject(Salon);
  private readonly auth = inject(AuthService);
  private readonly turnos = inject(TurnosService);
  private readonly router = inject(Router);
  private readonly ahora = signal(Date.now());

  protected readonly piso = this.salon.piso;
  protected readonly aviso = this.salon.aviso;
  protected readonly formatoSoles = formatoSoles;
  protected readonly etiquetaVista = etiquetaVistaMesa;

  constructor() {
    this.turnos.cargarTurno().subscribe({ error: () => undefined });
    interval(15_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ahora.set(Date.now()));
  }

  protected readonly unidad = computed(() => this.turnos.turno().unidad);
  protected readonly turnoAbierto = computed(() => this.turnos.turno().estado === 'ACTIVO');

  protected readonly mesas = computed(() => this.salon.mesasDelPiso());
  protected readonly todas = computed(() => this.salon.mesas());
  protected readonly activas = computed(() => this.todas().filter((m) => this.vista(m) !== 'libre').length);
  protected readonly pendientes = computed(
    () => this.todas().filter((m) => this.vista(m) === 'esperando').length,
  );
  protected readonly porCobrar = computed(() => this.todas().filter((m) => this.vista(m) === 'cuenta').length);
  protected readonly mesasPiso1 = computed(() => this.todas().filter((m) => m.piso === 1).length);
  protected readonly mesasPiso2 = computed(() => this.todas().filter((m) => m.piso === 2).length);

  protected readonly nombre = computed(() => {
    const u = this.auth.usuario();
    const nombre = u ? [u.nombre, u.apellido].filter(Boolean).join(' ') : '';
    return nombre || 'Mesero';
  });

  protected readonly iniciales = computed(() => {
    const u = this.auth.usuario();
    if (!u) {
      return 'M';
    }
    return [u.nombre, u.apellido]
      .filter((p): p is string => !!p)
      .map((p) => p.charAt(0).toUpperCase())
      .join('')
      .slice(0, 2) || 'M';
  });

  protected elegirPiso(piso: 1 | 2): void {
    this.salon.elegirPiso(piso);
  }

  protected abrir(mesa: MesaSalon): void {
    void this.router.navigate(['/mesero/mesa', mesa.piso, mesa.numero]);
  }

  protected vista(mesa: MesaSalon): VistaMesa {
    return vistaDeMesa(mesa, mesa.atencionId ? this.salon.lineasDe(mesa.atencionId) : []);
  }

  protected personas(mesa: MesaSalon): number {
    return this.salon.atencionDe(mesa.atencionId)?.comensales ?? 0;
  }

  protected minutos(mesa: MesaSalon): number {
    const atencion = this.salon.atencionDe(mesa.atencionId);
    return atencion ? minutosDesde(atencion.abiertaEn, this.ahora()) : 0;
  }

  protected total(mesa: MesaSalon): number {
    return mesa.atencionId ? this.salon.totalDe(mesa.atencionId) : 0;
  }
}
