/** Prototipo de salón (solo front). No refleja todavía las tablas de pedidos. */

export type PisoId = 1 | 2;

export type EstadoMesaSalon = 'LIBRE' | 'OCUPADA' | 'CUENTA';

/** Cómo se pinta la mesa en el salón. */
export type VistaMesa = 'libre' | 'ocupada' | 'esperando' | 'cuenta';

export type EstadoLinea = 'BORRADOR' | 'EN_COCINA' | 'PREPARADO' | 'ANULADO';

export type CategoriaMesero = 'criollo' | 'ejecutivo' | 'marino' | 'bebidas';

export interface MesaSalon {
  id: string;
  piso: PisoId;
  numero: number;
  estado: EstadoMesaSalon;
  atencionId: string | null;
}

export interface AtencionSalon {
  id: string;
  mesaId: string;
  paraLlevar: boolean;
  etiqueta: string;
  cliente: string;
  codigo: number;
  pagado: boolean;
  abiertaEn: number;
  comensales: number;
  comensalActivo: number;
}

export type EstadoCocinaPedido = 'cocina' | 'listo';
export type EstadoPagoPedido = 'cobrar' | 'pagado';
export type EstadoListaPedido = 'cocina-sin-pagar' | 'listo-sin-pagar' | 'cocina-pagado' | 'listo-pagado';
export type TonoListaPedido = 'cocina' | 'cobrar' | 'pagado';

export interface LineaPedido {
  id: string;
  atencionId: string;
  comensal: number;
  nombre: string;
  detalle: string;
  precio: number;
  cantidad: number;
  observacion: string;
  estado: EstadoLinea;
}

export interface PlatoCarta {
  id: string;
  nombre: string;
  precio: number;
  agotado?: boolean;
  imagen?: string;
}

export interface ResumenComensal {
  numero: number;
  lineas: readonly LineaPedido[];
  total: number;
}

export function claveMesa(piso: PisoId, numero: number): string {
  return `${piso}-${numero}`;
}

export function formatoSoles(valor: number): string {
  return `S/ ${valor.toFixed(2)}`;
}

export function minutosDesde(inicio: number, ahora = Date.now()): number {
  return Math.max(0, Math.floor((ahora - inicio) / 60_000));
}

export function normalizarBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

export function coincidePlato(plato: Pick<PlatoCarta, 'nombre'>, busqueda: string): boolean {
  const q = normalizarBusqueda(busqueda);
  return q.length === 0 || normalizarBusqueda(plato.nombre).includes(q);
}

export function totalDe(lineas: readonly LineaPedido[]): number {
  return lineas
    .filter((l) => l.estado !== 'ANULADO')
    .reduce((suma, l) => suma + l.precio * l.cantidad, 0);
}

export function pendientesDeEnvio(lineas: readonly LineaPedido[]): number {
  return lineas.filter((l) => l.estado === 'BORRADOR').reduce((n, l) => n + l.cantidad, 0);
}

export function resumenPorComensal(lineas: readonly LineaPedido[]): ResumenComensal[] {
  const mapa = new Map<number, LineaPedido[]>();
  for (const linea of lineas) {
    if (linea.estado === 'ANULADO') {
      continue;
    }
    const grupo = mapa.get(linea.comensal) ?? [];
    grupo.push(linea);
    mapa.set(linea.comensal, grupo);
  }
  return [...mapa.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([numero, items]) => ({ numero, lineas: items, total: totalDe(items) }));
}

export function puedeEditar(linea: Pick<LineaPedido, 'estado'>): boolean {
  return linea.estado === 'BORRADOR';
}

export function puedeCambiarEnCocina(linea: Pick<LineaPedido, 'estado'>): boolean {
  return linea.estado === 'EN_COCINA';
}

export function vistaDeMesa(mesa: Pick<MesaSalon, 'estado'>, lineas: readonly LineaPedido[]): VistaMesa {
  if (mesa.estado === 'LIBRE') {
    return 'libre';
  }
  const activas = lineas.filter((l) => l.estado !== 'ANULADO');
  const faltaEntregar = activas.some((l) => l.estado !== 'PREPARADO');
  const yaPidieron = activas.some((l) => l.estado === 'EN_COCINA' || l.estado === 'PREPARADO');
  if (faltaEntregar && yaPidieron) {
    return 'esperando';
  }
  if (activas.length > 0 && !faltaEntregar) {
    return 'cuenta';
  }
  return 'ocupada';
}

export function etiquetaVistaMesa(vista: VistaMesa): string {
  switch (vista) {
    case 'libre':
      return 'Libre';
    case 'ocupada':
      return 'Ocupada';
    case 'esperando':
      return 'Esperando pedido';
    case 'cuenta':
      return 'Por cobrar';
  }
}

export function estadoCocinaPedido(lineas: readonly LineaPedido[]): EstadoCocinaPedido {
  const activas = lineas.filter((l) => l.estado !== 'ANULADO');
  if (activas.length > 0 && activas.every((l) => l.estado === 'PREPARADO')) {
    return 'listo';
  }
  return 'cocina';
}

export function estadoPagoPedido(pagado: boolean): EstadoPagoPedido {
  return pagado ? 'pagado' : 'cobrar';
}

export function estadoListaPedido(lineas: readonly LineaPedido[], pagado: boolean): EstadoListaPedido {
  const listo = estadoCocinaPedido(lineas) === 'listo';
  if (listo && pagado) {
    return 'listo-pagado';
  }
  if (listo) {
    return 'listo-sin-pagar';
  }
  if (pagado) {
    return 'cocina-pagado';
  }
  return 'cocina-sin-pagar';
}

export function etiquetaListaPedido(estado: EstadoListaPedido): string {
  switch (estado) {
    case 'cocina-sin-pagar':
      return 'En cocina · sin pagar';
    case 'listo-sin-pagar':
      return 'Listo · sin pagar';
    case 'cocina-pagado':
      return 'En cocina · pagado';
    case 'listo-pagado':
      return 'Listo · pagado';
  }
}

export function tonoListaPedido(estado: EstadoListaPedido): TonoListaPedido {
  switch (estado) {
    case 'listo-pagado':
      return 'pagado';
    case 'listo-sin-pagar':
      return 'cobrar';
    default:
      return 'cocina';
  }
}

export function minutosPedido(inicio: number, ahora = Date.now()): string {
  const min = minutosDesde(inicio, ahora);
  if (min < 1) {
    return 'ahora';
  }
  return `${min} min`;
}

export function haceMinutos(inicio: number, ahora = Date.now()): string {
  const min = minutosDesde(inicio, ahora);
  if (min < 1) {
    return 'ahora';
  }
  return `hace ${min} min`;
}

export function resumenProductos(lineas: readonly LineaPedido[]): string {
  return lineas
    .filter((l) => l.estado !== 'ANULADO')
    .map((l) => {
      const nombre = l.nombre.split(' + ')[0];
      return l.cantidad > 1 ? `${l.cantidad}× ${nombre}` : nombre;
    })
    .join(' · ');
}

export function horaCorta(inicio: number): string {
  return new Date(inicio).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function etiquetaEstadoLinea(estado: EstadoLinea): string {
  switch (estado) {
    case 'BORRADOR':
      return 'Sin enviar';
    case 'EN_COCINA':
      return 'En cocina';
    case 'PREPARADO':
      return 'Listo';
    case 'ANULADO':
      return 'Anulado';
  }
}
