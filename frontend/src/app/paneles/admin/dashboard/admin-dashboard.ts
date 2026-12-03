import { crearConsultaAdmin } from '../analitica/admin-consulta';
import { HoraPico } from '../analitica/hora-pico';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FiltrosConsulta, Periodo, UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { Icono } from '../../../shared/ui/icono/icono';
import { numero, serieVentas, soles, textoVariacion, UNIDAD_NOMBRE, variacion } from '../analitica/admin-datos';
import { GraficoAdmin } from '../analitica/grafico-admin';
import { KpiAdmin, KpisAdmin } from '../analitica/kpis-admin';
import { mensajeDashboard } from './dashboard-comparacion';

@Component({
  selector: 'app-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FiltrosConsulta, Icono, RouterLink, GraficoAdmin, KpisAdmin, HoraPico],
  templateUrl: './admin-dashboard.html',
  styleUrls: ['../analitica/admin-layout.scss', './admin-dashboard.scss'],
})
export class AdminDashboard {
  protected readonly periodo = signal<Periodo>('semana');
  protected readonly unidad = signal<UnidadFiltro>('consolidado');
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly consulta = crearConsultaAdmin(this.periodo, this.unidad, this.desde, this.hasta, true);
  protected readonly datos = this.consulta.datos;
  protected readonly soles = soles;
  protected readonly numero = numero;
  protected readonly comparar = computed(() => this.periodo() !== 'rango');
  protected readonly indicadores = computed<KpiAdmin[]>(() => {
    const d = this.datos();
    const direccion = (a: number, b: number) => b === 0 || a === b ? 'neutro' as const : a > b ? 'sube' as const : 'baja' as const;
    return [
      { etiqueta: 'Ventas cobradas', valor: soles(d.total), icono: 'ventas', tono: 'azul', cambio: this.comparar() ? textoVariacion(d.total, d.totalAnterior) : undefined, direccion: direccion(d.total, d.totalAnterior), nota: this.comparar() ? 'vs. periodo anterior' : 'en estas fechas' },
      { etiqueta: 'Cuentas pagadas', valor: numero(d.ventas.length), icono: 'listo', tono: 'verde', cambio: this.comparar() ? textoVariacion(d.ventas.length, d.anteriores.length) : undefined, direccion: direccion(d.ventas.length, d.anteriores.length), nota: this.comparar() ? 'vs. periodo anterior' : 'en estas fechas' },
      { etiqueta: 'Promedio por cuenta', valor: soles(d.ticket), icono: 'pago', tono: 'morado', cambio: this.comparar() ? textoVariacion(d.ticket, d.ticketAnterior) : undefined, direccion: direccion(d.ticket, d.ticketAnterior), nota: this.comparar() ? 'vs. periodo anterior' : 'por cuenta pagada' },
    ];
  });

  protected readonly evolucion = computed(() => serieVentas(this.datos().ventas, this.datos().rango.dias === 1));
  protected readonly participacion = computed(() => this.unidad() === 'consolidado'
    ? this.porUnidad().map((u) => ({ etiqueta: u.nombre, valor: u.total }))
    : ['Mesa', 'Para llevar'].map((modalidad) => ({ etiqueta: modalidad, valor: this.datos().ventas.filter((v) => v.modalidad === modalidad).reduce((s, v) => s + v.total, 0) })));
  protected readonly porUnidad = computed(() => (['restaurante', 'polleria'] as const)
    .filter((u) => this.unidad() === 'consolidado' || u === this.unidad())
    .map((unidad) => {
      const ventas = this.datos().ventas.filter((v) => v.unidad === unidad);
      const anteriores = this.datos().anteriores.filter((v) => v.unidad === unidad);
      const total = ventas.reduce((s, v) => s + v.total, 0);
      const anterior = anteriores.reduce((s, v) => s + v.total, 0);
      return { unidad, nombre: UNIDAD_NOMBRE[unidad], total, cuentas: ventas.length, ticket: ventas.length ? Math.round(total / ventas.length) : 0, cambio: textoVariacion(total, anterior), sube: (variacion(total, anterior) ?? 0) >= 0 };
    }));
  protected readonly diferencias = computed(() => {
    const r = this.datos().rango;
    return this.datos().cajas.filter(c => c.diferencia != null && c.diferencia !== 0 && c.fechaCierre! >= r.inicio && c.fechaCierre! <= r.fin);
  });
  protected readonly comparacion = computed(() => mensajeDashboard(this.periodo(), this.datos().rango, this.comparar()));
}
