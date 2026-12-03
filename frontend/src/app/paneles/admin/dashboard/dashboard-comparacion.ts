import { Periodo } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { hoyLima, moverFecha, rangoDe } from '../analitica/admin-datos';

type RangoDashboard = ReturnType<typeof rangoDe>;

/** Referencias propias del Dashboard, sin alterar Reportes ni Control de caja. */
export function referenciaDashboard(periodo: Periodo, rango: RangoDashboard): RangoDashboard {
  if (rango.error || periodo === 'rango') return rango;
  if (periodo === 'mes') {
    const ultimoDiaAnterior = moverFecha(rango.inicio, -1);
    const mesAnterior = ultimoDiaAnterior.slice(0, 7);
    const dia = Math.min(Number(rango.fin.slice(8)), Number(ultimoDiaAnterior.slice(8)));
    return { ...rango, anteriorInicio: mesAnterior + '-01', anteriorFin: mesAnterior + '-' + dia.toString().padStart(2, '0') };
  }
  return { ...rango, anteriorInicio: moverFecha(rango.inicio, -7), anteriorFin: moverFecha(rango.fin, -7) };
}

/** Si la selección o su comparación cruza de año, ambas partes identifican su año. */
export function mensajeDashboard(periodo: Periodo, rango: RangoDashboard, comparar: boolean, anioActual = hoyLima().slice(0, 4)) {
  if (rango.error) return null;
  const fechas = [rango.inicio, rango.fin, ...(comparar ? [rango.anteriorInicio, rango.anteriorFin] : [])];
  const mostrarAnio = new Set(fechas.map((f) => f.slice(0, 4))).size > 1 || fechas.some((f) => f.slice(0, 4) !== anioActual);
  const fecha = (valor: string, dia = false) => new Intl.DateTimeFormat('es-PE', {
    ...(dia ? { weekday: 'long' as const } : {}), day: 'numeric', month: 'long',
    ...(mostrarAnio ? { year: 'numeric' as const } : {}), timeZone: 'UTC',
  }).format(new Date(valor + 'T12:00:00Z')).replace(',', '');
  const intervalo = (inicio: string, fin: string) => inicio === fin ? fecha(inicio)
    : (inicio.slice(0, 7) === fin.slice(0, 7) ? Number(inicio.slice(8)) : fecha(inicio)) + ' al ' + fecha(fin);
  const diario = periodo === 'hoy' || periodo === 'ayer';
  return {
    actual: diario ? 'Datos de ' + periodo + ' ' + fecha(rango.inicio, true) : 'Datos del ' + intervalo(rango.inicio, rango.fin),
    anterior: !comparar ? null : 'vs. ' + (diario ? fecha(rango.anteriorInicio, true) : intervalo(rango.anteriorInicio, rango.anteriorFin)),
  };
}
