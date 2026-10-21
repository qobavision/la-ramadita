import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { Icono } from '../../../shared/ui/icono/icono';
import { AlertaMesero, MeseroAlertas } from '../datos/mesero.alertas';

/** Aviso corto arriba. Deslizar o esperar lo quita; Alertas lo conserva. */
@Component({
  selector: 'app-mesero-globo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  template: `
    @if (globo(); as aviso) {
      <div
        class="ms-globo"
        [style.transform]="'translateX(' + arrastre() + 'px)'"
        (pointerdown)="empezar($event)"
        (pointermove)="mover($event)"
        (pointerup)="soltar(aviso.id)"
        (pointercancel)="soltar(aviso.id)"
      >
        <button type="button" class="ms-globo__cuerpo" (click)="abrir(aviso)">
          <span class="ms-globo__icono" [class.ms-globo__icono--turno]="aviso.tipo === 'turno'">
            <app-icono [nombre]="aviso.tipo === 'cocina' ? 'cocina' : 'reloj'" [tamano]="18" />
          </span>
          <span>
            <strong>{{ aviso.titulo }}</strong>
            <small>{{ aviso.detalle }}</small>
          </span>
        </button>
      </div>
    }
  `,
})
export class MeseroGlobo {
  private readonly alertas = inject(MeseroAlertas);
  private readonly router = inject(Router);
  private inicioX: number | null = null;
  private ignoraClick = false;

  private readonly enAlertas = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects.includes('/alertas')),
      startWith(this.router.url.includes('/alertas')),
    ),
    { initialValue: this.router.url.includes('/alertas') },
  );

  protected readonly globo = computed(() => (this.enAlertas() ? null : this.alertas.globo()));
  protected readonly arrastre = signal(0);

  constructor() {
    effect((onCleanup) => {
      const aviso = this.globo();
      if (!aviso) {
        return;
      }
      const id = aviso.id;
      const t = window.setTimeout(() => this.alertas.ocultarGlobo(id), 5200);
      onCleanup(() => window.clearTimeout(t));
    });
  }

  protected empezar(evento: PointerEvent): void {
    this.inicioX = evento.clientX;
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
  }

  protected mover(evento: PointerEvent): void {
    if (this.inicioX == null) {
      return;
    }
    this.arrastre.set(evento.clientX - this.inicioX);
  }

  protected soltar(id: string): void {
    const dx = this.arrastre();
    this.inicioX = null;
    this.arrastre.set(0);
    if (Math.abs(dx) > 72) {
      this.ignoraClick = true;
      this.alertas.ocultarGlobo(id);
    }
  }

  protected abrir(aviso: AlertaMesero): void {
    if (this.ignoraClick) {
      this.ignoraClick = false;
      return;
    }
    this.alertas.marcarLeida(aviso.id);
  }
}
