import { Periodo, UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';

/** Contrato de consultas reales; importes en céntimos. */
export type UnidadAdmin = Exclude<UnidadFiltro, 'consolidado'>;
export type MetodoAdmin = 'Efectivo' | 'Yape' | 'Plin' | 'Tarjeta' | 'Transferencia';
export interface ProductoAdmin { id: number; nombre: string; categoria: string; unidad: UnidadAdmin | 'ambas'; precio: number }
export interface LineaAdmin { producto: ProductoAdmin; cantidad: number; importe: number }
export interface VentaAdmin {
  id: number; codigo: string; fecha: string; hora: string; unidad: UnidadAdmin;
  modalidad: 'Mesa' | 'Para llevar'; referencia: string;
  lineas: LineaAdmin[]; pagos: { metodo: MetodoAdmin; importe: number }[]; total: number;
}
export interface MovimientoAdmin { hora: string; tipo: 'Ingreso' | 'Egreso'; motivo: string; importe: number; responsable: string }
export interface SesionAdmin {
  id: number; fecha: string; unidad: UnidadAdmin; cajero: string; apertura: string; cierre: string | null;
  cobrado: number; fondo: number; ingresos: number; egresos: number; esperado: number; contado: number | null;
  fechaCierre: string | null; observacion: string | null; cerradaPor: string | null;
  diferencia: number | null; metodos: { etiqueta: string; valor: number; color: string }[]; movimientos: MovimientoAdmin[];
}
export interface DatoGrafico { etiqueta: string; valor: number; secundario?: number; color?: string; detalle?: string; resultado?: string; tono?: 'ok' | 'falta' | 'sobra' | 'mixto' }
export const COLORES = ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b', '#64748b', '#06b6d4', '#ec4899', '#b45309'];
export const UNIDAD_NOMBRE: Record<UnidadAdmin, string> = { restaurante: 'Restaurante', polleria: 'Pollería' };
export const METODOS: readonly MetodoAdmin[] = ['Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'];
export const hoyLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function moverFecha(fecha: string, dias: number): string {
  const fechaUtc = new Date(`${fecha}T12:00:00Z`);
  fechaUtc.setUTCDate(fechaUtc.getUTCDate() + dias);
  return fechaUtc.toISOString().slice(0, 10);
}
export function soles(centimos: number): string {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 }).format(centimos / 100);
}
export function numero(valor: number): string { return new Intl.NumberFormat('es-PE').format(valor); }
export function fechaCorta(fecha: string): string {
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${fecha}T12:00:00Z`));
}
export function variacion(actual: number, anterior: number): number | null {
  return anterior > 0 ? (actual - anterior) / anterior * 100 : null;
}
export function textoVariacion(actual: number, anterior: number): string {
  const diferencia = variacion(actual, anterior);
  return diferencia == null ? 'Sin base de comparación' : `${diferencia > 0 ? '+' : ''}${diferencia.toFixed(1)} %`;
}
export function rangoDe(periodo: Periodo, desde = '', hasta = '') {
  let inicio = hoyLima();
  let fin = hoyLima();
  if (periodo === 'ayer') inicio = fin = moverFecha(hoyLima(), -1);
  if (periodo === 'semana') {
    const dia = new Date(`${hoyLima()}T12:00:00Z`).getUTCDay();
    inicio = moverFecha(hoyLima(), -(dia === 0 ? 6 : dia - 1));
  }
  if (periodo === 'mes') inicio = `${hoyLima().slice(0, 7)}-01`;
  if (periodo === 'rango') { inicio = desde || `${hoyLima().slice(0, 7)}-01`; fin = hasta || hoyLima(); }
  const valido = (fecha: string) => /^\d{4}-\d{2}-\d{2}$/.test(fecha) && Number.isFinite(Date.parse(`${fecha}T12:00:00Z`));
  const error = !valido(inicio) || !valido(fin) || inicio > fin || (Date.parse(fin) - Date.parse(inicio)) / 86_400_000 > 365 ? 'Elige fechas válidas, hasta 366 días por consulta.' : null;
  const dias = error ? 0 : Math.round((Date.parse(`${fin}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000) + 1;
  return { inicio, fin, dias, error, anteriorInicio: error ? inicio : moverFecha(inicio, -dias), anteriorFin: error ? fin : moverFecha(inicio, -1) };
}

export function serieVentas(ventas: readonly VentaAdmin[], porHora = false): DatoGrafico[] {
  const etiquetas = porHora ? Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`) : [...new Set(ventas.map((v) => v.fecha))].sort();
  return etiquetas.map((etiqueta) => {
    const grupo = ventas.filter((v) => (porHora ? `${v.hora.slice(0, 2)}:00` : v.fecha) === etiqueta);
    return { etiqueta: porHora ? etiqueta : fechaCorta(etiqueta), valor: grupo.filter((v) => v.unidad === 'restaurante').reduce((s, v) => s + v.total, 0), secundario: grupo.filter((v) => v.unidad === 'polleria').reduce((s, v) => s + v.total, 0) };
  });
}

export function rankingProductos(ventas: readonly VentaAdmin[]) {
  const ranking = new Map<number, { id: number; nombre: string; categoria: string; cantidad: number; importe: number }>();
  for (const venta of ventas) for (const linea of venta.lineas) {
    const anterior = ranking.get(linea.producto.id);
    ranking.set(linea.producto.id, { id: linea.producto.id, nombre: linea.producto.nombre, categoria: linea.producto.categoria,
      cantidad: (anterior?.cantidad ?? 0) + linea.cantidad, importe: (anterior?.importe ?? 0) + linea.importe });
  }
  return [...ranking.values()].sort((a, b) => b.importe - a.importe);
}


export interface Ocupacion { mesa: number; unidad: UnidadAdmin; inicio: number; fin: number | null }
export interface AnaliticaAdmin {
  ventas: VentaAdmin[]; anteriores: VentaAdmin[]; cajas: SesionAdmin[]; metodos: DatoGrafico[];
  recaudado: number; pendientes: number; cuentasPendientes: number; stockBajo: number;
  ocupaciones: Ocupacion[]; ocupacionesAnteriores: Ocupacion[]; generadoEn: number;
}
export function sinDatos(): AnaliticaAdmin {
  return { ventas: [], anteriores: [], cajas: [], metodos: [], recaudado: 0, pendientes: 0,
    cuentasPendientes: 0, stockBajo: 0, ocupaciones: [], ocupacionesAnteriores: [], generadoEn: 0 };
}

