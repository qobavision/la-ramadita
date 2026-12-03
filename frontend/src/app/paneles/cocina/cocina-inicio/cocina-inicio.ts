import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, concatMap, finalize, interval, merge, of } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Icono } from '../../../shared/ui/icono/icono';
import { OpcionSegmento, Segmento } from '../../../shared/ui/segmento/segmento';
import { CocinaService } from '../datos/cocina.service';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { mensajeDeError } from '../../../core/errores/api-error';
import { PedidoCocina, pedidoEnProceso, pedidoListo, pedidoNuevo } from '../datos/cocina.models';
import { CocinaTicket } from '../pedido/cocina-ticket';
import { SonidoCocina } from '../datos/sonido-cocina';

type FiltroCocina = 'todos' | 'pendientes' | 'llevar' | 'listos';

/** Tablero operativo de M08, sincronizado con los envíos reales del mesero. */
@Component({
  selector: 'app-cocina-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono, CocinaTicket, Segmento],
  providers: [SonidoCocina],
  templateUrl: './cocina-inicio.html',
  host: { '(document:fullscreenchange)': 'sincronizarPantalla()' },
})
export class CocinaInicio {
  private readonly auth = inject(AuthService);
  private readonly api = inject(CocinaService);
  private readonly destruccion = inject(DestroyRef);
  protected readonly tiempoReal = inject(PedidosTiempoReal);
  protected readonly sonido = inject(SonidoCocina);
  private platosConocidos: Set<string> | null = null;
  private readonly recargas = new Subject<void>();
  private readonly monitor = viewChild.required<ElementRef<HTMLElement>>('monitor');
  private readonly pedidos = signal<readonly PedidoCocina[]>([]);
  protected readonly guardando = signal<ReadonlySet<number>>(new Set());
  protected readonly cargando = signal(true);
  protected readonly zonas = signal<readonly { id: number; nombre: string }[]>([]);
  protected readonly zona = signal(leerZonaCocina());
  private readonly deZona = computed(() =>
    this.pedidos().filter((p) => p.mesa !== null && String(p.zonaId) === this.zona()),
  );
  private readonly paraLlevar = computed(() =>
    this.pedidos().filter(
      (pedido) =>
        pedido.mesa === null &&
        (pedido.zonaId == null || String(pedido.zonaId) === this.zona()),
    ),
  );
  private readonly tablero = computed(() => [...this.deZona(), ...this.paraLlevar()]);
  private readonly contexto = computed(() =>
    this.filtro() === 'llevar' ? this.paraLlevar() : this.tablero(),
  );
  protected readonly nuevos = computed(() => this.contexto().filter(pedidoNuevo));
  protected readonly enProceso = computed(() => this.contexto().filter(pedidoEnProceso));

  protected readonly ahora = signal(Date.now());
  protected readonly pantallaCompleta = signal(false);
  protected readonly aviso = signal('');
  protected readonly filtro = signal<FiltroCocina>('todos');
  protected readonly filtros = [
    { id: 'todos', etiqueta: 'Todos' },
    { id: 'pendientes', etiqueta: 'Pendientes' },
    { id: 'llevar', etiqueta: 'Para llevar' },
    { id: 'listos', etiqueta: 'Listos' },
  ] as const;
  protected readonly pendientes = computed(() => this.tablero().filter((p) => !pedidoListo(p)));
  protected readonly listos = computed(() => this.tablero().filter(pedidoListo));
  protected readonly opcionesZonas = computed<readonly OpcionSegmento[]>(() =>
    this.zonas().map((opcion) => ({
      valor: String(opcion.id),
      etiqueta: opcion.nombre,
    })),
  );
  protected readonly visibles = computed(() => {
    return [...this.pedidosDe(this.filtro())].sort((a, b) => {
      const listoA = pedidoListo(a);
      const listoB = pedidoListo(b);
      if (listoA !== listoB) {
        return Number(listoA) - Number(listoB);
      }
      if (listoA) {
        return (b.preparadoEn ?? b.enviadoEn) - (a.preparadoEn ?? a.enviadoEn);
      }
      return a.enviadoEn - b.enviadoEn;
    });
  });
  protected readonly unidad = signal('—');
  protected readonly turnoAbierto = signal(false);
  protected readonly reloj = computed(() =>
    new Date(this.ahora()).toLocaleTimeString('es-PE', {
      hour12: false,
      timeZone: 'America/Lima',
    }),
  );
  protected readonly nombre = computed(() => {
    const u = this.auth.usuario();
    return u ? [u.nombre, u.apellido].filter(Boolean).join(' ') : '';
  });
  protected readonly correo = computed(() => {
    const u = this.auth.usuario();
    return u?.empleado?.correoPersonal || u?.username || '';
  });
  protected readonly iniciales = computed(() => {
    const u = this.auth.usuario();
    return u
      ? [u.nombre, u.apellido]
          .filter((parte): parte is string => !!parte)
          .map((parte) => parte.charAt(0).toUpperCase())
          .join('')
          .slice(0, 2)
      : '';
  });

  constructor() {
    this.tiempoReal.activar();
    merge(of(undefined), this.tiempoReal.cambios, this.recargas)
      .pipe(
        concatMap(() =>
          this.api.listar().pipe(
            catchError((error) => {
              this.aviso.set(mensajeDeError(error, 'No se pudo consultar cocina. Reintenta.'));
              this.cargando.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destruccion),
      )
      .subscribe((tablero) => {
        this.pedidos.set(tablero.pedidos);
        this.zonas.set(tablero.zonas);
        if (!tablero.zonas.some((z) => String(z.id) === this.zona())) {
          this.elegirZona(tablero.zonas[0] ? String(tablero.zonas[0].id) : '');
        }
        this.avisarNuevosEnvios();
        this.unidad.set(
          tablero.unidad === 'RESTAURANTE'
            ? 'Restaurante'
            : tablero.unidad === 'POLLERIA'
              ? 'Pollería'
              : tablero.unidad,
        );
        this.turnoAbierto.set(tablero.turnoAbierto);
        this.cargando.set(false);
      });
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ahora.set(Date.now()));
  }

  protected cantidad(filtro: FiltroCocina): number {
    return this.pedidosDe(filtro).length;
  }

  private avisarNuevosEnvios(): void {
    const conocidos = this.platosConocidos;
    // La primera lectura establece la referencia sin avisar por pedidos anteriores.
    const hayNuevos = conocidos !== null && this.tablero().some((pedido) =>
      !pedidoListo(pedido) && pedido.platos.some((plato) =>
        plato.estadoItem === 'ACTIVO' && plato.estadoCocina !== 'PREPARADO' &&
        !conocidos.has(`${pedido.id}:${plato.id}`),
      ),
    );
    this.platosConocidos ??= new Set();
    // Incluye otras zonas y estados para que cambiar de filtro no repita el aviso.
    for (const pedido of this.pedidos()) {
      for (const plato of pedido.platos) {
        this.platosConocidos.add(`${pedido.id}:${plato.id}`);
      }
    }
    if (hayNuevos) this.sonido.avisar();
  }

  private pedidosDe(filtro: FiltroCocina): readonly PedidoCocina[] {
    switch (filtro) {
      case 'pendientes':
        return this.pendientes();
      case 'llevar':
        return this.paraLlevar();
      case 'listos':
        return this.listos();
      default:
        return this.contexto();
    }
  }

  protected preparar(pedidoId: number, platoId?: number, iniciar = false): void {
    if (this.guardando().has(pedidoId)) return;
    this.aviso.set('');
    this.guardando.update((ids) => new Set([...ids, pedidoId]));
    (iniciar
      ? this.api.iniciar(pedidoId, Number(this.zona()) || undefined)
      : this.api.preparar(pedidoId, platoId))
      .pipe(
        catchError((error) => {
          this.aviso.set(mensajeDeError(error, 'No se pudo actualizar el pedido.'));
          return of(undefined);
        }),
        finalize(() => {
          this.guardando.update((ids) => new Set([...ids].filter((id) => id !== pedidoId)));
          this.recargas.next();
        }),
        takeUntilDestroyed(this.destruccion),
      )
      .subscribe();
  }

  protected reintentar(): void {
    this.recargas.next();
  }

  protected elegirZona(valor: string): void {
    this.zona.set(valor);
    localStorage.setItem('lr.cocina.zona', valor);
  }

  protected elegirFiltro(valor: string): void {
    const opcion = this.filtros.find((f) => f.id === valor);
    if (opcion) this.filtro.set(opcion.id);
  }

  protected async alternarPantalla(): Promise<void> {
    this.aviso.set('');
    try {
      if (document.fullscreenElement === this.monitor().nativeElement) {
        await document.exitFullscreen();
      } else {
        await this.monitor().nativeElement.requestFullscreen();
      }
      this.sincronizarPantalla();
    } catch {
      this.aviso.set('No se pudo cambiar la pantalla completa. Vuelve a intentarlo.');
    }
  }

  protected sincronizarPantalla(): void {
    this.pantallaCompleta.set(document.fullscreenElement === this.monitor().nativeElement);
  }
}

function leerZonaCocina(): string {
  try {
    return localStorage.getItem('lr.cocina.zona') || '';
  } catch {
    return '';
  }
}
