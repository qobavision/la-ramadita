import { coincideBusqueda } from '../../../shared/texto/busqueda';
import { crearConsultaAdmin } from '../analitica/admin-consulta';
import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { Dialogo } from '../../../shared/ui/dialogo/dialogo';
import { FiltrosConsulta, Periodo, UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { Icono } from '../../../shared/ui/icono/icono';
import { OpcionSegmento, Segmento } from '../../../shared/ui/segmento/segmento';
import { DatoGrafico, fechaCorta, moverFecha, numero, SesionAdmin, soles, UNIDAD_NOMBRE } from '../analitica/admin-datos';
import { GraficoAdmin } from '../analitica/grafico-admin';
import { KpiAdmin, KpisAdmin } from '../analitica/kpis-admin';

type FiltroCaja = 'todas' | 'diferencias' | 'abiertas' | 'cerradas';

@Component({
  selector: 'app-admin-control-caja',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FiltrosConsulta, Icono, Segmento, Dialogo, GraficoAdmin, KpisAdmin],
  templateUrl: './admin-control-caja.html',
  styleUrl: '../analitica/admin-layout.scss',
})
export class AdminControlCaja {
  protected readonly periodo = signal<Periodo>('semana');
  protected readonly unidad = signal<UnidadFiltro>('consolidado');
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly filtroCaja = signal<FiltroCaja>('todas');
  protected readonly busqueda = signal('');
  protected readonly pagina = signal(0);
  protected readonly detalle = signal<SesionAdmin | null>(null);
  protected readonly consulta = crearConsultaAdmin(this.periodo, this.unidad, this.desde, this.hasta);
  protected readonly datos = this.consulta.datos;
  protected readonly soles = soles;
  protected readonly fecha = fechaCorta;
  protected readonly nombres = UNIDAD_NOMBRE;
  protected readonly filtrosCaja: readonly OpcionSegmento<FiltroCaja>[] = [
    { valor: 'todas', etiqueta: 'Todas' }, { valor: 'diferencias', etiqueta: 'Con diferencia' },
    { valor: 'abiertas', etiqueta: 'Abiertas' }, { valor: 'cerradas', etiqueta: 'Cerradas' },
  ];
  protected readonly indicadores = computed<KpiAdmin[]>(() => {
    const cajas = this.datos().cajas;
    const r = this.datos().rango;
    const cerradas = cajas.filter(c => c.fechaCierre != null && c.fechaCierre >= r.inicio && c.fechaCierre <= r.fin);
    const faltantes = -cerradas.reduce((s, c) => s + Math.min(0, c.diferencia ?? 0), 0);
    const sobrantes = cerradas.reduce((s, c) => s + Math.max(0, c.diferencia ?? 0), 0);
    return [
      { etiqueta: 'Total recaudado', valor: soles(this.datos().recaudado), icono: 'caja', tono: 'azul', nota: 'todos los medios de pago' },
      { etiqueta: 'Faltantes de efectivo', valor: soles(faltantes), icono: 'alerta', tono: 'ambar', nota: 'solo cajas cerradas' },
      { etiqueta: 'Sobrantes de efectivo', valor: soles(sobrantes), icono: 'pago', tono: 'morado', nota: 'se revisan por separado' },
      { etiqueta: 'Cierres con diferencia', valor: numero(cerradas.filter((c) => c.diferencia !== 0).length), icono: 'escudo', tono: 'ambar', nota: 'de ' + cerradas.length + ' cierres en el periodo' },
    ];
  });
  protected readonly metodos = computed(() => this.datos().metodos);
  protected readonly arqueos = computed(() => gruposCierre(this.datos().cajas, this.periodo(), this.datos().rango));
  protected readonly filtradas = computed(() => {
    const q = this.busqueda();
    return this.datos().cajas.filter((c) => {
      const estado = this.filtroCaja();
      const coincide = estado === 'todas' || estado === 'abiertas' && !c.cierre || estado === 'cerradas' && !!c.cierre
        || estado === 'diferencias' && c.diferencia != null && c.diferencia !== 0;
      return coincide && coincideBusqueda('Caja ' + c.id + ' ' + c.cajero + ' ' + UNIDAD_NOMBRE[c.unidad], q);
    });
  });
  protected readonly paginaActual = computed(() => Math.max(0, Math.min(this.pagina(), Math.ceil(this.filtradas().length / 8) - 1)));
  protected readonly visibles = computed(() => this.filtradas().slice(this.paginaActual() * 8, (this.paginaActual() + 1) * 8));
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.filtradas().length / 8)));
  constructor() { effect(() => { this.datos(); this.busqueda(); this.filtroCaja(); this.pagina.set(0); }); }
  protected buscar(evento: Event): void { this.busqueda.set((evento.target as HTMLInputElement).value); }
  protected moverPagina(delta: number): void { this.pagina.set(this.paginaActual() + delta); }
  protected estado(c: SesionAdmin): string { return c.cierre == null ? 'Abierta' : c.diferencia! < 0 ? 'Faltante' : c.diferencia! > 0 ? 'Sobrante' : 'Cuadrada'; }
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export function resultadoGrupo(cierres: readonly { diferencia: number | null }[]): { texto: string; tono: 'ok' | 'falta' | 'sobra' | 'mixto' } {
  const faltan = -cierres.reduce((s, c) => s + Math.min(0, c.diferencia ?? 0), 0);
  const sobran = cierres.reduce((s, c) => s + Math.max(0, c.diferencia ?? 0), 0);
  if (faltan > 0 && sobran > 0) return { texto: 'Con diferencia', tono: 'mixto' };
  if (faltan > 0) return { texto: `Faltan ${soles(faltan)}`, tono: 'falta' };
  if (sobran > 0) return { texto: `Sobran ${soles(sobran)}`, tono: 'sobra' };
  return { texto: '✓ Cuadró', tono: 'ok' };
}

function gruposCierre(cajas: readonly SesionAdmin[], periodo: Periodo, rango: { inicio: string; fin: string; dias: number }): DatoGrafico[] {
  const cerradas = cajas.filter((c) => c.cierre != null && c.contado != null && c.fechaCierre! >= rango.inicio && c.fechaCierre! <= rango.fin)
    .map(c => ({ ...c, fecha: c.fechaCierre! }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || ordenHora(a.cierre!) - ordenHora(b.cierre!));
  const modo = periodo === 'hoy' || periodo === 'ayer' || (periodo === 'rango' && rango.dias <= 1) ? 'cierre'
    : periodo === 'semana' || (periodo === 'rango' && rango.dias <= 7) ? 'dia' : 'semana';
  if (modo === 'cierre') return cerradas.map((c) => barra([c], UNIDAD_NOMBRE[c.unidad], horaDe(c.cierre!)));
  if (modo === 'dia') return [...new Set(cerradas.map((c) => c.fecha))].map((fecha) => barra(cerradas.filter((c) => c.fecha === fecha), DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()]));
  const grupos = new Map<string, { titulo: string; cierres: SesionAdmin[] }>();
  const mismoMes = rango.inicio.slice(0, 7) === rango.fin.slice(0, 7);
  for (const cierre of cerradas) {
    const bloque = mismoMes ? bloqueDelMes(cierre.fecha, rango) : bloqueLunes(cierre.fecha, rango);
    const actual = grupos.get(bloque.clave) ?? { titulo: bloque.titulo, cierres: [] };
    actual.cierres.push(cierre);
    grupos.set(bloque.clave, actual);
  }
  return [...grupos.values()].map((grupo) => barra(grupo.cierres, grupo.titulo));
}

function barra(cierres: readonly SesionAdmin[], etiqueta: string, detalle?: string): DatoGrafico {
  const lectura = resultadoGrupo(cierres);
  return {
    etiqueta, detalle, tono: lectura.tono, resultado: lectura.texto,
    valor: cierres.reduce((s, c) => s + c.esperado, 0),
    secundario: cierres.reduce((s, c) => s + (c.contado ?? 0), 0),
  };
}

function horaDe(cierre: string): string { return cierre.slice(-5); }

function ordenHora(cierre: string): number {
  const [hora, minuto] = horaDe(cierre).split(':').map(Number);
  return (cierre.includes('+1') ? 24 * 60 : 0) + hora * 60 + minuto;
}

function bloqueDelMes(fecha: string, rango: { inicio: string; fin: string }): { clave: string; titulo: string } {
  const dia = Number(fecha.slice(8, 10));
  const inicioDia = Math.floor((dia - 1) / 7) * 7 + 1;
  const ultimo = new Date(Date.UTC(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), 0)).getUTCDate();
  const finDia = Math.min(inicioDia + 6, ultimo);
  const mes = fecha.slice(0, 7);
  const desdeBloque = `${mes}-${String(inicioDia).padStart(2, '0')}`;
  const hastaBloque = `${mes}-${String(finDia).padStart(2, '0')}`;
  const desde = desdeBloque < rango.inicio ? rango.inicio : desdeBloque;
  const hasta = hastaBloque > rango.fin ? rango.fin : hastaBloque;
  return { clave: desdeBloque, titulo: etiquetaDias(desde, hasta) };
}

function bloqueLunes(fecha: string, rango: { inicio: string; fin: string }): { clave: string; titulo: string } {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  const lunes = moverFecha(fecha, -(dia === 0 ? 6 : dia - 1));
  const domingo = moverFecha(lunes, 6);
  const desde = lunes < rango.inicio ? rango.inicio : lunes;
  const hasta = domingo > rango.fin ? rango.fin : domingo;
  return { clave: lunes, titulo: etiquetaDias(desde, hasta) };
}

function etiquetaDias(inicio: string, fin: string): string {
  const dia = (fecha: string) => Number(fecha.slice(8, 10));
  const mes = (fecha: string) => new Intl.DateTimeFormat('es-PE', { month: 'short', timeZone: 'UTC' }).format(new Date(`${fecha}T12:00:00Z`)).replace('.', '');
  if (inicio.slice(0, 7) === fin.slice(0, 7)) return dia(inicio) === dia(fin) ? `${dia(inicio)} ${mes(inicio)}.` : `${dia(inicio)}–${dia(fin)} ${mes(inicio)}.`;
  return `${dia(inicio)} ${mes(inicio)}. – ${dia(fin)} ${mes(fin)}.`;
}
