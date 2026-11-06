import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { ComprasService } from '../../../inventario/compras.service';
import { InsumosService } from '../../../inventario/insumos.service';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { Dialogo } from '../../../shared/ui/dialogo/dialogo';
import { EncabezadoPagina } from '../../../shared/ui/encabezado-pagina/encabezado-pagina';
import { Icono, NombreIcono } from '../../../shared/ui/icono/icono';
import { OpcionSegmento, Segmento } from '../../../shared/ui/segmento/segmento';
import { ColumnaTabla, TablaListado } from '../../../shared/ui/tabla-listado/tabla-listado';
import { TurnosService } from '../../../turnos/turnos.service';
import { PersonalTurno, estadoStockDe, formatoSoles } from '../datos/supervision.models';
import { OperacionService } from './operacion.service';
import {
  CajaMonitoreo,
  FiltroCajasInicio,
  FiltroCocinaInicio,
  FiltroMesasInicio,
  MesaMonitoreo,
  PedidoCocinaMonitoreo,
  claseEstadoCajaInicio,
  claseEstadoCocinaInicio,
  filtrarCajasMonitoreo,
  filtrarCocinaMonitoreo,
  filtrarMesasMonitoreo,
  resumenProductos,
  textoOpcional,
  totalMesa,
} from './inicio.monitoreo';

type TonoIndicador = 'ambar' | 'verde' | 'morado' | 'azul' | 'rojo';

interface IndicadorInicio {
  etiqueta: string;
  valor: string;
  nota?: string;
  icono: NombreIcono;
  tono: TonoIndicador;
}

@Component({
  selector: 'app-supervision-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sv-inicio' },
  imports: [EncabezadoPagina, Icono, Segmento, TablaListado, Dialogo],
  templateUrl: './supervision-inicio.html',
})
export class SupervisionInicio {
  private readonly turnosApi = inject(TurnosService);
  private readonly comprasApi = inject(ComprasService);
  private readonly insumosApi = inject(InsumosService);
  private readonly operacionApi = inject(OperacionService);
  private readonly tiempoReal = inject(PedidosTiempoReal);

  constructor() {
    this.tiempoReal.activar();
    this.cargarCatalogos();
    this.cargarOperacion();
    this.tiempoReal.cambios.pipe(takeUntilDestroyed()).subscribe(() => this.cargarOperacion());
    interval(30_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.cargarOperacion());
  }

  protected readonly pedidosEnCurso = signal(0);
  protected readonly pedidosAtendidos = signal(0);
  protected readonly ventas = signal(0);
  protected readonly cajas = signal<CajaMonitoreo[]>([]);
  protected readonly cocina = signal<PedidoCocinaMonitoreo[]>([]);
  protected readonly mesas = signal<MesaMonitoreo[]>([]);
  protected readonly filtroCajas = signal<FiltroCajasInicio>('Todas');
  protected readonly filtroCocina = signal<FiltroCocinaInicio>('Todos');
  protected readonly filtroMesas = signal<FiltroMesasInicio>('Todas');
  protected readonly busquedaCajas = signal('');
  protected readonly busquedaCocina = signal('');
  protected readonly busquedaMesas = signal('');
  protected readonly pedidoDetalle = signal<PedidoCocinaMonitoreo | null>(null);

  protected readonly formatoSoles = formatoSoles;
  protected readonly resumenProductos = resumenProductos;
  protected readonly textoOpcional = textoOpcional;
  protected readonly totalMesa = totalMesa;
  protected readonly claseEstadoCajaInicio = claseEstadoCajaInicio;
  protected readonly claseEstadoCocinaInicio = claseEstadoCocinaInicio;

  protected readonly filtrosCajas: readonly OpcionSegmento<FiltroCajasInicio>[] = [
    { valor: 'Todas', etiqueta: 'Todas' },
    { valor: 'Abierta', etiqueta: 'Abiertas' },
    { valor: 'Cerrada', etiqueta: 'Cerradas' },
  ];

  protected readonly filtrosCocina: readonly OpcionSegmento<FiltroCocinaInicio>[] = [
    { valor: 'Todos', etiqueta: 'Todos' },
    { valor: 'Nuevo', etiqueta: 'Nuevos' },
    { valor: 'En preparación', etiqueta: 'En preparación' },
    { valor: 'Preparado', etiqueta: 'Preparados' },
  ];

  protected readonly filtrosMesas: readonly OpcionSegmento<FiltroMesasInicio>[] = [
    { valor: 'Todas', etiqueta: 'Todas' },
    { valor: 'Libre', etiqueta: 'Libres' },
    { valor: 'Ocupada', etiqueta: 'Ocupadas' },
    { valor: 'Por cobrar', etiqueta: 'Por cobrar' },
  ];

  protected readonly indicadores = computed<readonly IndicadorInicio[]>(() => {
    const personal = this.turnosApi.personal();
    const insumos = this.insumosApi.lista().filter((i) => i.activo !== false);
    const bajos = insumos.filter((i) => estadoStockDe(i) === 'STOCK BAJO').length;
    const agotados = insumos.filter((i) => estadoStockDe(i) === 'AGOTADO').length;
    const compras = this.comprasApi.lista();
    const pendientes = compras.filter((c) => c.estado === 'Pendiente').length;
    const parciales = compras.filter((c) => c.estado === 'Parcial').length;

    return [
      {
        etiqueta: 'Pedidos en curso',
        valor: String(this.pedidosEnCurso()),
        icono: 'pedidos',
        tono: 'verde',
      },
      {
        etiqueta: 'Pedidos atendidos hoy',
        valor: String(this.pedidosAtendidos()),
        icono: 'historial',
        tono: 'verde',
      },
      {
        etiqueta: 'Personal activo',
        valor: String(personal.length),
        nota: detallePersonal(personal),
        icono: 'empleados',
        tono: 'morado',
      },
      {
        etiqueta: 'Compras por recibir',
        valor: String(pendientes + parciales),
        nota: pendientes + parciales > 0 ? detalleCompras(pendientes, parciales) : undefined,
        icono: 'compras',
        tono: 'ambar',
      },
      {
        etiqueta: 'Alertas de stock',
        valor: String(bajos + agotados),
        nota: bajos + agotados > 0 ? detalleStock(bajos, agotados) : undefined,
        icono: 'alerta',
        tono: 'rojo',
      },
      {
        etiqueta: 'Ventas del día',
        valor: formatoSoles(this.ventas()),
        icono: 'ventas',
        tono: 'azul',
      },
    ];
  });

  protected readonly cajasVisibles = computed(() =>
    filtrarCajasMonitoreo(this.cajas(), this.filtroCajas(), this.busquedaCajas()),
  );
  protected readonly vacioCajas = computed(() => this.cajasVisibles().length === 0);
  protected readonly cocinaVisible = computed(() =>
    filtrarCocinaMonitoreo(this.cocina(), this.filtroCocina(), this.busquedaCocina()),
  );
  protected readonly vacioCocina = computed(() => this.cocinaVisible().length === 0);
  protected readonly mesasVisibles = computed(() =>
    filtrarMesasMonitoreo(this.mesas(), this.filtroMesas(), this.busquedaMesas()),
  );
  protected readonly vacioMesas = computed(() => this.mesasVisibles().length === 0);

  protected readonly columnasCajas: readonly ColumnaTabla[] = [
    { titulo: 'Sesión' },
    { titulo: 'Zona' },
    { titulo: 'Responsable' },
    { titulo: 'Hora de apertura' },
    { titulo: 'Estado' },
    { titulo: 'Monto cobrado', numerica: true },
  ];

  protected readonly columnasCocina: readonly ColumnaTabla[] = [
    { titulo: 'Pedido' },
    { titulo: 'Mesa / Para llevar' },
    { titulo: 'Mesero' },
    { titulo: 'Contenido' },
    { titulo: 'Estado' },
    { titulo: 'Tiempo' },
    { titulo: 'Detalle', numerica: true },
  ];

  protected readonly columnasMesas: readonly ColumnaTabla[] = [
    { titulo: 'Mesa' },
    { titulo: 'Zona' },
    { titulo: 'Mesero' },
    { titulo: 'Pedido' },
    { titulo: 'Tiempo' },
    { titulo: 'Total actual', numerica: true },
  ];

  protected buscarCajas(evento: Event): void {
    this.busquedaCajas.set((evento.target as HTMLInputElement).value);
  }

  protected buscarCocina(evento: Event): void {
    this.busquedaCocina.set((evento.target as HTMLInputElement).value);
  }

  protected buscarMesas(evento: Event): void {
    this.busquedaMesas.set((evento.target as HTMLInputElement).value);
  }

  protected abrirDetalle(pedido: PedidoCocinaMonitoreo): void {
    this.pedidoDetalle.set(pedido);
  }

  protected cerrarDetalle(): void {
    this.pedidoDetalle.set(null);
  }

  private cargarCatalogos(): void {
    this.turnosApi.cargarPersonal().subscribe({ error: () => undefined });
    this.comprasApi.cargar().subscribe({ error: () => undefined });
    this.insumosApi.cargar().subscribe({ error: () => undefined });
  }

  private cargarOperacion(): void {
    this.operacionApi.cargar().subscribe({
      next: (operacion) => {
        this.pedidosEnCurso.set(operacion.pedidosEnCurso);
        this.pedidosAtendidos.set(operacion.pedidosAtendidos);
        this.ventas.set(Number(operacion.ventas) || 0);
        this.cajas.set(operacion.cajas);
        this.cocina.set(operacion.cocina);
        this.mesas.set(operacion.mesas);
      },
      error: () => undefined,
    });
  }
}

function detallePersonal(personal: readonly PersonalTurno[]): string {
  if (personal.length === 0) {
    return 'Sin personal en turno';
  }
  let administradores = 0;
  let supervisores = 0;
  let meseros = 0;
  let cocina = 0;
  let caja = 0;
  for (const p of personal) {
    const funcion = p.funcionActual.toUpperCase();
    if (funcion.includes('ADMINISTRADOR')) {
      administradores += 1;
    } else if (funcion.includes('SUPERVISOR')) {
      supervisores += 1;
    } else if (funcion.includes('CAJA')) {
      caja += 1;
    } else if (funcion.includes('COCINA')) {
      cocina += 1;
    } else {
      meseros += 1;
    }
  }
  const partes: string[] = [];
  if (administradores > 0) {
    partes.push(`${administradores} administrador${administradores === 1 ? '' : 'es'}`);
  }
  if (supervisores > 0) {
    partes.push(`${supervisores} supervisor${supervisores === 1 ? '' : 'es'}`);
  }
  partes.push(`${meseros} ${meseros === 1 ? 'mesero' : 'meseros'}`);
  partes.push(`${cocina} cocina`);
  partes.push(`${caja} caja`);
  return partes.join(' · ');
}

function detalleStock(bajos: number, agotados: number): string {
  const etiquetaBajo = bajos === 1 ? 'bajo' : 'bajos';
  const etiquetaAgotado = agotados === 1 ? 'agotado' : 'agotados';
  return `${bajos} ${etiquetaBajo} · ${agotados} ${etiquetaAgotado}`;
}

function detalleCompras(pendientes: number, parciales: number): string {
  const etiquetaPendiente = pendientes === 1 ? 'pendiente' : 'pendientes';
  const etiquetaParcial = parciales === 1 ? 'parcial' : 'parciales';
  return `${pendientes} ${etiquetaPendiente} · ${parciales} ${etiquetaParcial}`;
}
