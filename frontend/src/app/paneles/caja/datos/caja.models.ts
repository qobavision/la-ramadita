export const METODOS_PAGO = ['Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
export interface ConsumoCaja {
  id: string;
  nombre: string;
  cantidad: number;
  precio: number;
}
export interface CuentaCaja {
  id: number;
  codigo: string;
  mesa: string | null;
  zona: string;
  cliente: string;
  mesero: string;
  creadaEn: number;
  productos: ConsumoCaja[];
  cobrable?: boolean;
}
export interface PartePago {
  metodo: MetodoPago;
  importe: number;
  referencia: string;
}
export interface AplicacionPago {
  productoId: string;
  importe: number;
}
export interface SeleccionProducto {
  productoId: string;
  cantidad: number;
}
export interface CobroCaja {
  id: number;
  cuentaId: number;
  cajaId: number;
  fecha: number;
  partes: PartePago[];
  aplicaciones: AplicacionPago[];
  recibido: number;
  vuelto: number;
}
export interface BoletaCaja {
  unidad: 'Restaurante' | 'Pollería';
  id: number;
  numero: string;
  fecha: number;
  cuenta: CuentaCaja;
  cliente: string;
  documento: string;
  cajero: string;
  pagos: CobroCaja[];
  total: number;
  baseImponible: number;
  impuesto: number;
  tasaImpuesto: number;
}
export interface PrecuentaCaja {
  cuenta: CuentaCaja;
  unidad: 'Restaurante' | 'Pollería';
  fecha: number;
  total: number;
  pagado: number;
  saldo: number;
}
export interface MovimientoCaja {
  id: number;
  cajaId: number;
  tipo: 'Ingreso' | 'Egreso';
  importe: number;
  motivo: string;
  fecha: number;
  responsable: string;
}
export interface SesionCaja {
  unidad: string;
  id: number;
  abierta: boolean;
  apertura: number | null;
  fondo: number;
  cierre?: number | null;
  contado?: number | null;
  esperado?: number | null;
  observacion?: string;
  cerradaPor?: string;
}
export interface EstadoCaja {
  cuentas: CuentaCaja[];
  cobros: CobroCaja[];
  boletas: BoletaCaja[];
  movimientos: MovimientoCaja[];
  caja: SesionCaja;
  cierres: SesionCaja[];
  turnoAbierto: boolean;
}
/** Todos los importes internos están en céntimos enteros. */
export function soles(centimos: number): string {
  return `S/ ${(centimos / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export function centimos(texto: string): number | null {
  const limpio = String(texto).trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(limpio)) return null;
  const [enteros, decimales = ''] = limpio.split('.');
  const valor = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  return Number.isSafeInteger(valor) ? valor : null;
}
export function decimal(importe: number): string {
  return (importe / 100).toFixed(2);
}
export function totalCuenta(cuenta: CuentaCaja): number {
  return cuenta.productos.reduce((total, p) => total + p.cantidad * p.precio, 0);
}
export function horaCaja(fecha: number): string {
  return new Date(fecha).toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
export function fechaCaja(fecha: number): string {
  return new Date(fecha).toLocaleDateString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
