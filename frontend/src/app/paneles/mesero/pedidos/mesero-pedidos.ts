import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Icono } from '../../../shared/ui/icono/icono';
import { TurnosService } from '../../../turnos/turnos.service';
import {
  AtencionSalon,
  MesaSalon,
  estadoListaPedido,
  etiquetaListaPedido,
  formatoSoles,
  minutosPedido,
  normalizarBusqueda,
  resumenProductos,
  tonoListaPedido,
  totalDe,
} from '../datos/mesero.models';

type FiltroPedidos = 'todos' | 'mesas' | 'llevar';
import { MeseroSalon } from '../datos/mesero.salon';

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
  protected readonly unidad = computed(() => this.turnos.turno().unidad);
  protected readonly turnoAbierto = computed(() => this.turnos.turno().estado === 'ACTIVO');
  protected readonly busqueda = signal('');
  protected readonly filtro = signal<FiltroPedidos>('todos');

  protected readonly todas = computed(() => {
    const ahora = this.ahora();
    return this.salon
      .atenciones()
      .filter((atencion) => this.salon.lineasDe(atencion.id).some((l) => l.estado !== 'ANULADO'))
      .slice()
      .sort((a, b) => b.abiertaEn - a.abiertaEn)
      .map((atencion) => {
        const lineas = this.salon.lineasDe(atencion.id);
        const mesa = this.salon.mesas().find((m) => m.id === atencion.mesaId);
        const estado = estadoListaPedido(lineas, atencion.pagado);
        return {
          atencion,
          titulo: tituloDe(atencion, mesa),
          codigo: `#${String(atencion.codigo).padStart(2, '0')}`,
          tiempo: minutosPedido(atencion.abiertaEn, ahora),
          resumen: resumenProductos(lineas),
          total: totalDe(lineas),
          estado,
          tono: tonoListaPedido(estado),
        };
      });
  });

  protected readonly cantidadMesas = computed(() => this.todas().filter((f) => !f.atencion.paraLlevar).length);
  protected readonly cantidadLlevar = computed(() => this.todas().filter((f) => f.atencion.paraLlevar).length);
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
      return [fila.titulo, fila.codigo, fila.atencion.cliente, fila.resumen, String(fila.atencion.codigo)].some((texto) =>
        normalizarBusqueda(texto).includes(q),
      );
    });
  });

  constructor() {
    this.turnos.cargarTurno().subscribe({ error: () => undefined });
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
    const atencion = this.salon.nuevoLlevar();
    void this.router.navigateByUrl(`/mesero/llevar/${atencion.id}`);
  }

  protected abrir(atencion: AtencionSalon): void {
    if (atencion.paraLlevar) {
      void this.router.navigateByUrl(`/mesero/llevar/${atencion.id}`);
      return;
    }
    const [piso, numero] = atencion.mesaId.split('-');
    void this.router.navigateByUrl(`/mesero/mesa/${piso}/${numero}`);
  }
}

function tituloDe(atencion: AtencionSalon, mesa: MesaSalon | undefined): string {
  if (atencion.paraLlevar) {
    return atencion.cliente || 'Para llevar';
  }
  if (!mesa) {
    return atencion.etiqueta;
  }
  return `Mesa ${mesa.numero} · Piso ${mesa.piso}`;
}
