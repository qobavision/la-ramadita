import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { interval } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Icono } from '../../../shared/ui/icono/icono';
import { TurnosService, turnoEnCurso } from '../../../turnos/turnos.service';
import {
  MesaSalon,
  VistaMesa,
  etiquetaVistaMesa,
  formatoSoles,
  minutosDesde,
  numeroMesa,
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

  protected readonly zonaId = this.salon.zonaId;
  protected readonly zonas = this.salon.zonas;
  protected readonly aviso = this.salon.aviso;
  protected readonly formatoSoles = formatoSoles;
  protected readonly etiquetaVista = etiquetaVistaMesa;
  protected readonly numeroMesa = numeroMesa;

  constructor() {
    this.salon.cargar().subscribe({ error: () => this.salon.avisar('No se pudo cargar el salón') });
    interval(15_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ahora.set(Date.now()));
  }

  protected readonly turnoAbierto = computed(() => turnoEnCurso(this.turnos.turno().estado));
  protected readonly unidad = computed(() => (this.turnoAbierto() ? this.turnos.turno().unidad : '—'));

  protected readonly mesas = computed(() => this.salon.mesasDeZona());
  protected readonly todas = computed(() => this.salon.mesas());
  protected readonly activas = computed(() =>
    this.turnoAbierto() ? this.todas().filter((m) => this.vista(m) !== 'libre').length : 0,
  );
  protected readonly pendientes = computed(() =>
    this.turnoAbierto() ? this.todas().filter((m) => this.vista(m) === 'esperando').length : 0,
  );
  protected readonly porCobrar = computed(() =>
    this.turnoAbierto() ? this.todas().filter((m) => this.vista(m) === 'cuenta').length : 0,
  );

  protected readonly nombre = computed(() => {
    const u = this.auth.usuario();
    const nombre = u ? [u.nombre, u.apellido].filter(Boolean).join(' ') : '';
    return nombre || 'Mesero';
  });

  protected readonly correo = computed(() => {
    const u = this.auth.usuario();
    return u?.empleado?.correoPersonal || u?.username || '';
  });

  protected readonly fechaHoy = computed(() => {
    this.ahora();
    const texto = new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      timeZone: 'America/Lima',
    }).format(new Date());
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });

  protected readonly iniciales = computed(() => {
    const u = this.auth.usuario();
    if (!u) {
      return 'M';
    }
    return (
      [u.nombre, u.apellido]
        .filter((p): p is string => !!p)
        .map((p) => p.charAt(0).toUpperCase())
        .join('')
        .slice(0, 2) || 'M'
    );
  });

  protected elegirZona(zonaId: number): void {
    this.salon.elegirZona(zonaId);
  }

  protected abrir(mesa: MesaSalon): void {
    void this.router.navigate(['/mesero/mesa', mesa.id]);
  }

  protected vista(mesa: MesaSalon): VistaMesa {
    return vistaDeMesa(mesa, mesa.atencionId ? this.salon.lineasDe(mesa.atencionId) : []);
  }

  protected personas(mesa: MesaSalon): number | null {
    return this.salon.atencionDe(mesa.atencionId)?.comensales ?? null;
  }

  protected minutos(mesa: MesaSalon): number | null {
    const atencion = this.salon.atencionDe(mesa.atencionId);
    return atencion?.envioCocinaEn != null ? minutosDesde(atencion.envioCocinaEn, this.ahora()) : null;
  }

  protected total(mesa: MesaSalon): number {
    return mesa.atencionId ? this.salon.totalDe(mesa.atencionId) : 0;
  }
}
