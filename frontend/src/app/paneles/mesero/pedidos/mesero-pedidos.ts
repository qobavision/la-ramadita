import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Icono } from '../../../shared/ui/icono/icono';
import { TurnosService, turnoEnCurso } from '../../../turnos/turnos.service';
import {
  AtencionSalon,
  MesaSalon,
  estadoListaPedido,
  etiquetaListaPedido,
  formatoSoles,
  minutosPedido,
  normalizarBusqueda,
  numeroMesa,
  resumenProductos,
  tonoListaPedido,
  totalDe,
} from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';

type FiltroPedidos = 'todos' | 'mesas' | 'llevar';

@Component({
  selector: 'app-mesero-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  templateUrl: './mesero-pedidos.html',
})
export class MeseroPedidos {
  private readonly salon = inject(MeseroSalon);
  private readonly router = inject(Router);
  private readonly turnos = inject(TurnosService);
  private readonly ahora = signal(Date.now());

  protected readonly formatoSoles = formatoSoles;
  protected readonly etiquetaEstado = etiquetaListaPedido;
  protected readonly aviso = this.salon.aviso;
  protected readonly turnoAbierto = computed(() => turnoEnCurso(this.turnos.turno().estado));
  protected readonly unidad = computed(() => (this.turnoAbierto() ? this.turnos.turno().unidad : '—'));
  protected readonly busqueda = signal('');
  protected readonly filtro = signal<FiltroPedidos>('todos');

  protected readonly todas = computed(() => {
    const ahora = this.ahora();
    return this.salon
      .atenciones()
      .slice()
      .sort((a, b) => b.abiertaEn - a.abiertaEn)
      .map((atencion) => {
        const lineas = this.salon.lineasDe(atencion.id);
        const mesa = this.salon.mesas().find((m) => m.id === atencion.mesaId);
        const estado = estadoListaPedido(lineas);
        return {
          atencion,
          titulo: tituloDe(atencion, mesa),
          codigo: atencion.codigo,
          tiempo: atencion.envioCocinaEn != null ? minutosPedido(atencion.envioCocinaEn, ahora) : 'Sin enviar',
          resumen: resumenProductos(lineas) || 'Sin productos',
          total: totalDe(lineas),
          estado,
          tono: tonoListaPedido(estado),
        };
      });
  });

  protected readonly cantidadTodas = computed(() => (this.turnoAbierto() ? this.todas().length : 0));
  protected readonly cantidadMesas = computed(
    () => (this.turnoAbierto() ? this.todas().filter((f) => !f.atencion.paraLlevar).length : 0),
  );
  protected readonly cantidadLlevar = computed(
    () => (this.turnoAbierto() ? this.todas().filter((f) => f.atencion.paraLlevar).length : 0),
  );
  protected readonly filas = computed(() => {
    const filtro = this.filtro();
    const q = normalizarBusqueda(this.busqueda());
    return this.todas().filter((fila) => {
      if (filtro === 'mesas' && fila.atencion.paraLlevar) {
        return false;
      }
      if (filtro === 'llevar' && !fila.atencion.paraLlevar) {
        return false;
      }
      if (!q) {
        return true;
      }
      return [fila.titulo, fila.codigo, fila.atencion.cliente, fila.resumen].some((texto) =>
        normalizarBusqueda(texto).includes(q),
      );
    });
  });

  constructor() {
    this.salon
      .cargar()
      .subscribe({ error: () => this.salon.avisar('No se pudieron cargar los pedidos') });
    const tick = window.setInterval(() => this.ahora.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => window.clearInterval(tick));
  }

  protected buscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  protected elegirFiltro(filtro: FiltroPedidos): void {
    this.filtro.set(filtro);
  }

  protected abrirNuevo(): void {
    if (!this.turnoAbierto()) {
      return;
    }
    this.salon.nuevoLlevar().subscribe({
      next: (atencion) =>
        void this.router.navigate(['/mesero/llevar', atencion.id], {
          queryParams: { origen: 'pedidos' },
        }),
      error: () => this.salon.avisar('No se pudo crear el pedido para llevar'),
    });
  }

  protected abrir(atencion: AtencionSalon): void {
    if (atencion.paraLlevar) {
      void this.router.navigate(['/mesero/llevar', atencion.id], {
        queryParams: { origen: 'pedidos' },
      });
      return;
    }
    if (atencion.mesaId != null) {
      void this.router.navigate(['/mesero/mesa', atencion.mesaId], {
        queryParams: { origen: 'pedidos' },
      });
    }
  }
}

function tituloDe(atencion: AtencionSalon, mesa: MesaSalon | undefined): string {
  if (atencion.paraLlevar) {
    return atencion.cliente || 'Para llevar';
  }
  if (!mesa) {
    return atencion.etiqueta;
  }
  return `Mesa ${numeroMesa(mesa.numero)} · ${mesa.zona}`;
}
