import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icono } from '../../../shared/ui/icono/icono';
import { UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { AnaliticaAdmin, moverFecha, Ocupacion, UNIDAD_NOMBRE } from './admin-datos';

const HORA = 3_600_000;
const inicioDia = (fecha: string) => Date.parse(fecha + 'T00:00:00-05:00');

/** Une intervalos de la misma mesa y barre segmentos [inicio, fin), sin contar cierres como ocupación. */
export function ocupacionPorHora(filas: readonly Ocupacion[], inicio: string, fin: string, ahora: number) {
  const desde = inicioDia(inicio), hasta = Math.min(inicioDia(moverFecha(fin, 1)), ahora);
  const observado = Array<number>(24).fill(0);
  const duraciones = Array<number>(24).fill(0);
  const maximos = Array<number>(24).fill(0);
  for (let t = desde; t < hasta; t += HORA) observado[((t / HORA - 5) % 24 + 24) % 24] += Math.min(t + HORA, hasta) - t;
  const mesas = new Map<number, [number, number][]>();
  for (const fila of filas) {
    const a = Math.max(fila.inicio, desde), b = Math.min(fila.fin ?? ahora, hasta);
    if (a < b) mesas.set(fila.mesa, [...(mesas.get(fila.mesa) ?? []), [a, b]]);
  }
  const eventos = new Map<number, number>();
  const agregar = (a: number, b: number) => {
    eventos.set(a, (eventos.get(a) ?? 0) + 1); eventos.set(b, (eventos.get(b) ?? 0) - 1);
  };
  for (const intervalos of mesas.values()) {
    intervalos.sort((a, b) => a[0] - b[0]);
    let [a, b] = intervalos[0];
    for (const [c, d] of intervalos.slice(1)) {
      if (c <= b) b = Math.max(b, d);
      else { agregar(a, b); [a, b] = [c, d]; }
    }
    agregar(a, b);
  }
  let ocupadas = 0, previo = desde;
  for (const [t, cambio] of [...eventos].sort((a, b) => a[0] - b[0])) {
    for (let a = previo; a < t;) {
      const hora = ((Math.floor(a / HORA) - 5) % 24 + 24) % 24;
      const b = Math.min(t, (Math.floor(a / HORA) + 1) * HORA);
      duraciones[hora] += ocupadas * (b - a);
      maximos[hora] = Math.max(maximos[hora], ocupadas);
      a = b;
    }
    ocupadas += cambio; previo = t;
  }
  return { maximos, promedios: duraciones.map((d, h) => observado[h] ? d / observado[h] : 0) };
}

@Component({
  selector: 'app-hora-pico',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article aria-label="Horas pico">
      <header><span>{{ unidad() === 'consolidado' ? 'Horas pico' : 'Hora pico' }}</span><app-icono nombre="reloj" [tamano]="17" /></header>
      @if (hayPico() && unidad() === 'consolidado') {
        <div class="valores valores--ambos">
          @for (p of picos(); track p.unidad) {
            <strong><i [class.polleria]="p.unidad === 'polleria'"></i>{{ p.hora === '—' ? p.nombre + ' —' : p.nombre + ' de ' + p.hora }}</strong>
          }
        </div>
      } @else {
        <strong class="unico">{{ hayPico() ? picos()[0].hora : '—' }}</strong>
      }
      <footer>{{ hayPico() ? 'Horario con más afluencia' : 'Sin ocupación registrada' }}</footer>
    </article>
  `,
  styles: `
    :host { display:block; min-width:0; height:100%; }
    article { height:100%; display:flex; flex-direction:column; background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:20px; box-shadow:0 1px 3px #0f172a04; }
    header { display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:12px; color:#64748b; font-weight:600; }
    app-icono { color:#b45309; background:#fffbeb; padding:8px; border-radius:10px; }
    .valores { margin:12px 0 14px; display:flex; flex-direction:column; gap:8px; min-width:0; }
    .unico { display:block; margin:12px 0 14px; font-size:clamp(23px,2.2vw,31px); letter-spacing:-1.1px; }
    strong { display:flex; align-items:center; gap:8px; min-width:0; color:#0f172a; font-weight:800; line-height:1.15; }
    .valores--ambos strong { font-size:clamp(15px,1.15vw,18px); letter-spacing:-0.03em; }
    i { width:7px; height:7px; flex-shrink:0; border-radius:50%; background:#2563eb; } i.polleria { background:#10b981; }
    footer { margin-top:auto; color:#94a3b8; font-size:10px; }
    @media(max-width:480px) { article { padding:14px; } header { font-size:10px; } app-icono { padding:5px; } .unico { font-size:22px; } }
  `,
})
export class HoraPico {
  readonly datos = input.required<AnaliticaAdmin & { rango: { inicio: string; fin: string; dias: number; anteriorInicio: string; anteriorFin: string } }>();
  readonly unidad = input.required<UnidadFiltro>();
  protected readonly picos = computed(() => {
    const d = this.datos(), r = d.rango;
    return (['restaurante', 'polleria'] as const).filter(u => this.unidad() === 'consolidado' || this.unidad() === u).map(unidad => {
      const actual = ocupacionPorHora(d.ocupaciones.filter(o => o.unidad === unidad), r.inicio, r.fin, d.generadoEn);
      const valores = r.dias === 1 ? actual.maximos : actual.promedios;
      const maximo = Math.max(...valores), hora = valores.indexOf(maximo);
      return { unidad, nombre: UNIDAD_NOMBRE[unidad], hora: maximo > 0 ? tramoHora(hora) : '—' };
    });
  });

  protected readonly hayPico = computed(() => this.picos().some(p => p.hora !== '—'));
}
function tramoHora(hora: number): string {
  const marca = (h: number) => (h < 12 ? 'a. m.' : 'p. m.');
  const numero = (h: number) => h % 12 || 12;
  const siguiente = (hora + 1) % 24;
  return marca(hora) === marca(siguiente)
    ? `${numero(hora)} a ${numero(siguiente)} ${marca(siguiente)}`
    : `${numero(hora)} ${marca(hora)} a ${numero(siguiente)} ${marca(siguiente)}`;
}
