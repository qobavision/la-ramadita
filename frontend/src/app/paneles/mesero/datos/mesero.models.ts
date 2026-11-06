/** Contratos del panel Mesero. Los IDs siguen las tablas reales. */

export type EstadoMesaSalon = 'LIBRE' | 'OCUPADA' | 'CUENTA';

/** Cómo se pinta la mesa en el salón. */
export type VistaMesa = 'libre' | 'ocupada' | 'esperando' | 'cuenta';

export type EstadoLinea = 'BORRADOR' | 'EN_COCINA' | 'EN_PREPARACION' | 'PREPARADO' | 'ANULADO';

export type CategoriaMesero = 'criollo' | 'ejecutivo' | 'marino' | 'brasa' | 'chifa' | 'combos' | 'bebidas';

export interface MesaSalon {
  id: number;
  zonaId: number;
  zona: string;
  numero: string;
  estado: EstadoMesaSalon;
  atencionId: number | null;
}

export interface AtencionSalon {
  id: number;
  mesaId: number | null;
  paraLlevar: boolean;
  etiqueta: string;
  cliente: string;
  codigo: string;
  abiertaEn: number;
  envioCocinaEn?: number | null;
  comensales: number;
  comensalActivo: number;
  meseroResponsable: string;
}

export type EstadoCocinaPedido = 'cocina' | 'preparacion' | 'listo';
export type EstadoListaPedido = 'sin-enviar' | EstadoCocinaPedido;
export type TonoListaPedido = 'cocina' | 'listo';

export interface LineaPedido {
  id: string;
  atencionId: number;
  pedidoId: number | null;
  productoId: number;
  entradaProductoId: number | null;
  comensal: number;
  nombre: string;
  detalle: string;
  precio: number;
  cantidad: number;
  observacion: string;
  estado: EstadoLinea;
  pedidoConfirmado?: boolean;
  bebida?: boolean;
}

export interface PlatoCarta {
  id: number;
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

export function numeroMesa(numero: string | number): string {
  return String(numero).padStart(2, '0');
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

export function vistaDeMesa(mesa: Pick<MesaSalon, 'estado'>, lineas: readonly LineaPedido[]): VistaMesa {
  if (mesa.estado === 'LIBRE') {
    return 'libre';
  }
  const activas = lineas.filter((l) => l.estado !== 'ANULADO');
  const faltaEntregar = activas.some(
    (l) => l.estado !== 'BORRADOR' && (l.estado !== 'PREPARADO' || l.pedidoConfirmado === false),
  );
  if (faltaEntregar) {
    return 'esperando';
  }
  const listoCobrar =
    mesa.estado === 'CUENTA' ||
    activas.some((l) => l.estado === 'PREPARADO' && l.pedidoConfirmado !== false);
  return listoCobrar ? 'cuenta' : 'ocupada';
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
  const enviadas = lineas.filter((l) => l.estado !== 'ANULADO' && l.estado !== 'BORRADOR');
  if (enviadas.length > 0 && enviadas.every((l) => l.estado === 'PREPARADO' && l.pedidoConfirmado !== false)) {
    return 'listo';
  }
  return enviadas.some((l) => l.estado === 'EN_PREPARACION' || (l.estado === 'PREPARADO' && l.pedidoConfirmado === false)) ? 'preparacion' : 'cocina';
}

export function estadoListaPedido(lineas: readonly LineaPedido[]): EstadoListaPedido {
  const enviadas = lineas.filter((l) => l.estado !== 'ANULADO' && l.estado !== 'BORRADOR');
  if (enviadas.length === 0) {
    return 'sin-enviar';
  }
  return estadoCocinaPedido(lineas);
}

export function etiquetaListaPedido(estado: EstadoListaPedido): string {
  switch (estado) {
    case 'sin-enviar':
      return 'Sin enviar';
    case 'cocina':
      return 'En cocina';
    case 'preparacion':
      return 'En preparación';
    case 'listo':
      return 'Listo';
  }
}

export function tonoListaPedido(estado: EstadoListaPedido): TonoListaPedido {
  return estado === 'listo' ? 'listo' : 'cocina';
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

export function puedeAnularLinea(linea: Pick<LineaPedido, 'estado' | 'bebida' | 'pedidoConfirmado'>): boolean {
  if (linea.pedidoConfirmado) return false;
  return linea.estado === 'BORRADOR' || linea.estado === 'EN_COCINA'
    || !!linea.bebida && (linea.estado === 'EN_PREPARACION' || linea.estado === 'PREPARADO' && linea.pedidoConfirmado === false);
}

export function etiquetaEstadoLinea(estado: EstadoLinea): string {
  switch (estado) {
    case 'BORRADOR':
      return 'Sin enviar';
    case 'EN_COCINA':
      return 'En cocina';
    case 'EN_PREPARACION':
      return 'En preparación';
    case 'PREPARADO':
      return 'Listo';
    case 'ANULADO':
      return 'Anulado';
  }
}

export function etiquetaEstadoMesa(estado: EstadoMesaSalon): string {
  switch (estado) {
    case 'LIBRE':
      return 'Libre';
    case 'OCUPADA':
      return 'Ocupada';
    case 'CUENTA':
      return 'Por cobrar';
  }
}
