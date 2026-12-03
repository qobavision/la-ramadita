import { crearConsultaAdmin } from '../analitica/admin-consulta';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FiltrosConsulta, Periodo, UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { Icono, NombreIcono } from '../../../shared/ui/icono/icono';
import { fechaCorta, moverFecha, numero, rankingProductos, serieVentas, soles, textoVariacion, UNIDAD_NOMBRE, VentaAdmin } from '../analitica/admin-datos';
import { GraficoAdmin } from '../analitica/grafico-admin';

interface Lectura { icono: NombreIcono; etiqueta: string; valor: string; detalle: string }

type Pestana = 'analisis' | 'productos' | 'horarios' | 'dia';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

@Component({
  selector: 'app-admin-reportes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FiltrosConsulta, GraficoAdmin, Icono],
  templateUrl: './admin-reportes.html',
  styleUrl: '../analitica/admin-layout.scss',
})
export class AdminReportes {
  protected readonly periodo = signal<Periodo>('mes');
  protected readonly unidad = signal<UnidadFiltro>('consolidado');
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly pestana = signal<Pestana>('productos');
  protected readonly orden = signal<'importe' | 'cantidad'>('importe');
  protected readonly consulta = crearConsultaAdmin(this.periodo, this.unidad, this.desde, this.hasta);
  protected readonly datos = this.consulta.datos;
  protected readonly soles = soles;
  protected readonly numero = numero;
  protected readonly fecha = fechaCorta;
  protected readonly negocio = computed(() => {
    const unidad = this.unidad();
    return unidad === 'consolidado' ? 'Ambos' : UNIDAD_NOMBRE[unidad];
  });
  protected readonly pestanas: readonly { id: Pestana; etiqueta: string }[] = [
    { id: 'productos', etiqueta: 'Productos' },
    { id: 'horarios', etiqueta: 'Horarios de atención' },
    { id: 'dia', etiqueta: 'Importes por día' },
    { id: 'analisis', etiqueta: 'Análisis inteligente' },
  ];
  protected readonly franjas = Array.from({ length: 12 }, (_, i) => i * 2);
  protected readonly horas = computed(() => {
    const serie = serieVentas(this.datos().ventas, true);
    if (this.unidad() === 'restaurante') return serie.map((d) => ({ etiqueta: d.etiqueta, valor: d.valor }));
    if (this.unidad() === 'polleria') return serie.map((d) => ({ etiqueta: d.etiqueta, valor: d.secundario ?? 0 }));
    return serie;
  });
  protected readonly seriesHoras = computed(() => this.unidad() === 'consolidado' ? ['Restaurante', 'Pollería'] as const : []);
  protected readonly productos = computed(() => rankingProductos(this.datos().ventas).sort((a, b) => b[this.orden()] - a[this.orden()]));
  protected readonly ranking = computed(() => this.productos().slice(0, 8).map((p) => ({ etiqueta: p.nombre, valor: p[this.orden()] })));
  protected readonly categorias = computed(() => [...new Set(this.productos().map((p) => p.categoria))].map((categoria) => ({
    etiqueta: categoria, valor: this.productos().filter((p) => p.categoria === categoria).reduce((s, p) => s + p.importe, 0),
  })).sort((a, b) => b.valor - a.valor));
  protected readonly modalidades = computed(() => ['Mesa', 'Para llevar'].map((m) => ({ etiqueta: m, valor: this.datos().ventas.filter((v) => v.modalidad === m).length })));
  protected readonly horaPico = computed(() => {
    const hora = [...this.horas()].sort((a, b) => this.totalHora(b) - this.totalHora(a))[0];
    return hora && this.totalHora(hora) > 0 ? hora : undefined;
  });
  protected readonly porDia = computed(() => [...new Set(this.datos().ventas.map((v) => v.fecha))].sort().map((fecha) => {
    const ventas = this.datos().ventas.filter((v) => v.fecha === fecha);
    const restaurante = ventas.filter((v) => v.unidad === 'restaurante').reduce((s, v) => s + v.total, 0);
    const polleria = ventas.filter((v) => v.unidad === 'polleria').reduce((s, v) => s + v.total, 0);
    return { fecha, restaurante, polleria, total: restaurante + polleria, cuentas: ventas.length };
  }).reverse());
  protected readonly mapa = computed(() => {
    const { rango, ventas } = this.datos();
    const fechas = rango.dias > 0 ? Array.from({ length: rango.dias }, (_, i) => moverFecha(rango.inicio, i)) : [];
    const porFecha = rango.dias <= 7;
    const filas = porFecha
      ? fechas.map((fecha) => ({ titulo: `${DIAS_CORTOS[diaSemana(fecha)]} ${fechaCorta(fecha)}`, detalle: '', celdas: this.franjas.map((hora) => cobro(ventas, (v) => v.fecha === fecha, hora)), incluir: true }))
      : DIAS.map((nombre, indice) => {
        const delDia = fechas.filter((fecha) => diaSemana(fecha) === indice);
        return {
          titulo: capital(nombre),
          detalle: delDia.length === 1 ? 'ese día' : `los ${delDia.length} juntos`,
          celdas: this.franjas.map((hora) => cobro(ventas, (v) => diaSemana(v.fecha) === indice, hora)),
          incluir: delDia.length > 0,
        };
      }).filter((fila) => fila.incluir);
    const pico = filas.flatMap((fila) => fila.celdas.map((valor, i) => ({ titulo: fila.titulo, detalle: fila.detalle, hora: this.franjas[i], valor })))
      .sort((a, b) => b.valor - a.valor)[0];
    const ambos = this.unidad() === 'consolidado' ? ' Restaurante y Pollería van en el mismo monto.' : '';
    const nota = rango.dias <= 1
      ? `La fila es la de este día. Cada columna son dos horas seguidas: 20–22 es de 8 a 10 de la noche. El recuadro marca cuándo entró más dinero.${ambos}`
      : porFecha
        ? `Cada fila es un día de este periodo y trae su fecha. Es ese día, no todos los lunes del mes. Más azul, más dinero.${ambos}`
        : `Cada fila junta los días iguales de este periodo. Domingo reúne todos los domingos; si debajo dice «juntos», el monto no es de un solo día. Más azul, más dinero.${ambos}`;
    return { filas, pico: pico && pico.valor > 0 ? pico : null, nota };
  });
  protected readonly maxMapa = computed(() => Math.max(1, ...this.mapa().filas.flatMap((f) => f.celdas)));
  protected readonly analisis = computed(() => {
    const datos = this.datos();
    const titulo = this.tituloPeriodo();
    const fechas = datos.rango.dias ? `${fechaCorta(datos.rango.inicio)} al ${fechaCorta(datos.rango.fin)}` : '';
    if (datos.rango.error || !datos.ventas.length) {
      return { titulo, fechas, cifra: '', resumen: datos.rango.error ? 'Corrige las fechas para ver la lectura.' : 'No hay cobros en este periodo.', apoyo: '', tarjetas: [] as Lectura[], vacio: true };
    }
    const unidad = this.unidad();
    const tarjetas: Lectura[] = [];
    if (this.periodo() !== 'rango' && datos.totalAnterior > 0) {
      const anterior = datos.rango.dias === 1
        ? `el día anterior (${fechaCorta(datos.rango.anteriorFin)})`
        : `los ${datos.rango.dias} días anteriores (${fechaCorta(datos.rango.anteriorInicio)} al ${fechaCorta(datos.rango.anteriorFin)})`;
      const igual = datos.total === datos.totalAnterior;
      tarjetas.push({
        icono: 'tendencia',
        etiqueta: 'Contra el periodo anterior',
        valor: igual ? 'Igual' : textoVariacion(datos.total, datos.totalAnterior),
        detalle: igual ? `Se cobró lo mismo que ${anterior}.` : `Se cobró ${datos.total > datos.totalAnterior ? 'más' : 'menos'} que ${anterior}.`,
      });
    }
    if (unidad === 'consolidado') {
      const restaurante = datos.ventas.filter((v) => v.unidad === 'restaurante').reduce((s, v) => s + v.total, 0);
      const polleria = datos.ventas.filter((v) => v.unidad === 'polleria').reduce((s, v) => s + v.total, 0);
      tarjetas.push({
        icono: 'mesas',
        etiqueta: 'Entre los dos negocios',
        valor: restaurante === polleria ? 'Van parejos' : restaurante > polleria ? 'Restaurante' : 'Pollería',
        detalle: `Restaurante ${soles(restaurante)} · Pollería ${soles(polleria)}.`,
      });
    }
    const ranking = rankingProductos(datos.ventas);
    const porDinero = ranking[0];
    const porCantidad = [...ranking].sort((a, b) => b.cantidad - a.cantidad)[0];
    if (porDinero) tarjetas.push({ icono: 'productos', etiqueta: 'El plato que más dejó', valor: porDinero.nombre, detalle: `${soles(porDinero.importe)} en ${numero(porDinero.cantidad)} unidades.` });
    if (porCantidad && porCantidad.id !== porDinero?.id) tarjetas.push({ icono: 'lista', etiqueta: 'El más pedido', valor: porCantidad.nombre, detalle: `${numero(porCantidad.cantidad)} unidades.` });
    const hora = this.horaPico();
    if (hora) tarjetas.push({ icono: 'reloj', etiqueta: 'La hora con más movimiento', valor: hora.etiqueta, detalle: `Entró ${soles(this.totalHora(hora))}. Es dinero cobrado, no la cantidad de personas.` });
    const pico = this.mapa().pico;
    if (pico && datos.rango.dias > 1) {
      const tramo = `${String(pico.hora).padStart(2, '0')}:00 a ${String(pico.hora + 2).padStart(2, '0')}:00`;
      tarjetas.push({
        icono: 'calendario',
        etiqueta: 'El rato más fuerte',
        valor: `${pico.titulo} · ${tramo}`,
        detalle: datos.rango.dias <= 7 ? `En ese día entraron ${soles(pico.valor)}.` : `Junta cada ${pico.titulo.toLocaleLowerCase('es')} del periodo: ${soles(pico.valor)}.`,
      });
    }
    const donde = unidad === 'consolidado' ? '' : ` en ${UNIDAD_NOMBRE[unidad]}`;
    return {
      titulo, fechas, cifra: soles(datos.total), apoyo: `Promedio por cuenta ${soles(datos.ticket)}`,
      resumen: `${this.frasePeriodo()}${donde} se cobró en ${numero(datos.ventas.length)} cuentas.`,
      tarjetas, vacio: false,
    };
  });

  protected porcentaje(importe: number): string { return this.datos().total ? (importe / this.datos().total * 100).toFixed(1) + ' %' : '0 %'; }
  protected colorCelda(valor: number): string { return valor ? 'rgba(37,99,235,' + (0.15 + valor / this.maxMapa() * 0.85) + ')' : '#f1f5f9'; }
  protected tramo(hora: number): string { return `${hora}–${hora + 2}`; }
  private totalHora(dato: { valor: number; secundario?: number }): number { return dato.valor + (dato.secundario ?? 0); }
  private tituloPeriodo(): string {
    const rango = this.datos().rango;
    switch (this.periodo()) {
      case 'hoy': return 'Análisis inteligente de hoy';
      case 'ayer': return 'Análisis inteligente de ayer';
      case 'semana': return 'Análisis inteligente de esta semana';
      case 'mes': return 'Análisis inteligente de este mes';
      default: return rango.inicio === rango.fin ? `Análisis inteligente del ${fechaCorta(rango.inicio)}` : `Análisis inteligente del ${fechaCorta(rango.inicio)} al ${fechaCorta(rango.fin)}`;
    }
  }

  constructor() {
    const ruta = inject(ActivatedRoute, { optional: true });
    if (!ruta) return;
    const vista = toSignal(ruta.queryParamMap, { initialValue: ruta.snapshot.queryParamMap });
    effect(() => {
      const id = vista().get('vista');
      if (id === 'productos' || id === 'horarios' || id === 'dia' || id === 'analisis') this.pestana.set(id);
    });
  }

  private frasePeriodo(): string {
    const rango = this.datos().rango;
    switch (this.periodo()) {
      case 'hoy': return 'Hoy';
      case 'ayer': return 'Ayer';
      case 'semana': return 'Esta semana';
      case 'mes': return 'Este mes';
      default: return rango.inicio === rango.fin ? `El ${fechaCorta(rango.inicio)}` : `Del ${fechaCorta(rango.inicio)} al ${fechaCorta(rango.fin)}`;
    }
  }
}

function diaSemana(fecha: string): number {
  return (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7;
}

function cobro(ventas: readonly VentaAdmin[], coincide: (venta: VentaAdmin) => boolean, hora: number): number {
  return ventas.filter((v) => coincide(v) && Number(v.hora.slice(0, 2)) >= hora && Number(v.hora.slice(0, 2)) < hora + 2).reduce((s, v) => s + v.total, 0);
}

function capital(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
}
