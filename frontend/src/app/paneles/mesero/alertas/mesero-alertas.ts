import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Icono } from '../../../shared/ui/icono/icono';
import { TurnosService, turnoEnCurso } from '../../../turnos/turnos.service';
import { AlertaMesero, MeseroAlertas } from '../datos/mesero.alertas';
import { haceMinutos } from '../datos/mesero.models';

@Component({
  selector: 'app-mesero-alertas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  templateUrl: './mesero-alertas.html',
})
export class MeseroAlertasPagina {
  private readonly alertas = inject(MeseroAlertas);
  private readonly turnos = inject(TurnosService);
  private readonly ahora = signal(Date.now());

  protected readonly sinLeer = this.alertas.sinLeer;
  protected readonly turnoAbierto = computed(() => turnoEnCurso(this.turnos.turno().estado));
  protected readonly unidad = computed(() => (this.turnoAbierto() ? this.turnos.turno().unidad : '—'));
  protected readonly filas = computed(() => {
    const ahora = this.ahora();
    return this.alertas
      .lista()
      .slice()
      .sort((a, b) => b.creadaEn - a.creadaEn)
      .map((alerta) => ({ alerta, tiempo: haceMinutos(alerta.creadaEn, ahora) }));
  });

  constructor() {
    this.turnos.cargarTurno().subscribe({ error: () => undefined });
    const tick = window.setInterval(() => this.ahora.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => window.clearInterval(tick));
  }

  protected abrir(alerta: AlertaMesero): void {
    this.alertas.marcarLeida(alerta.id);
  }

  protected marcarTodas(): void {
    this.alertas.marcarTodas();
  }
}
