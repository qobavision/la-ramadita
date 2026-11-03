/** Contrato de presentación de M08, compartido con CocinaResponse del backend. */
export interface PlatoCocina {
  pedidoId?: number;
  adicional?: boolean;
  id: number;
  nombre: string;
  cantidad: number;
  observacion?: string | null;
  entrada?: string | null;
  estadoItem: 'ACTIVO' | 'CANCELADO';
  estadoCocina: 'PENDIENTE' | 'EN_PREPARACION' | 'PREPARADO';
  cambio?: string;
}

export interface PedidoCocina {
  estado: 'ENVIADO_COCINA' | 'EN_PREPARACION' | 'PREPARADO';
  id: number;
  codigo: string;
  mesa: string | null;
  zona: string;
  zonaId: number | null;
  cocineroId: number | null;
  cocinero: string | null;
  puedeOperar: boolean;
  cliente?: string | null;
  mesero: string;
  enviadoEn: number;
  preparadoEn?: number | null;
  adicional?: boolean;
  cambio?: string;
  platos: readonly PlatoCocina[];
}

export function agruparPlatosCocina(platos: readonly PlatoCocina[]): PlatoCocina[] {
  const grupos = new Map<string, PlatoCocina>();
  const orden: string[] = [];
  for (const plato of platos) {
    const clave = [
      plato.nombre,
      plato.entrada ?? '',
      (plato.observacion ?? '').trim(),
      plato.cambio ?? '',
      plato.estadoItem,
      plato.estadoCocina,
    ].join('\0');
    const actual = grupos.get(clave);
    if (actual) {
      grupos.set(clave, { ...actual, cantidad: actual.cantidad + plato.cantidad });
    } else {
      grupos.set(clave, { ...plato });
      orden.push(clave);
    }
  }
  return orden
    .map((clave) => grupos.get(clave)!)
    .sort((a, b) => rangoPlatoCocina(a) - rangoPlatoCocina(b));
}

function rangoPlatoCocina(plato: PlatoCocina): number {
  if (plato.estadoItem === 'CANCELADO') {
    return 2;
  }
  if (plato.estadoCocina === 'PREPARADO') {
    return 1;
  }
  return 0;
}

export function platosPendientes(pedido: PedidoCocina): number {
  return pedido.platos
    .filter((p) => p.estadoItem === 'ACTIVO' && p.estadoCocina !== 'PREPARADO')
    .reduce((n, p) => n + p.cantidad, 0);
}

export function pedidoListo(pedido: PedidoCocina): boolean {
  return pedido.estado === 'PREPARADO';
}

export function pedidoEnProceso(pedido: PedidoCocina): boolean {
  if (pedidoListo(pedido)) {
    return false;
  }
  if (pedido.estado === 'EN_PREPARACION') {
    return true;
  }
  return pedido.platos.some((p) => p.estadoItem === 'ACTIVO' && p.estadoCocina === 'PREPARADO');
}

export function pedidoNuevo(pedido: PedidoCocina): boolean {
  return !pedidoListo(pedido) && !pedidoEnProceso(pedido);
}

export function tiempoEspera(pedido: PedidoCocina, ahora: number): string {
  const segundos = Math.max(
    0,
    Math.floor(((pedido.preparadoEn ?? ahora) - pedido.enviadoEn) / 1000),
  );
  return `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}

export function nombrePedido(pedido: PedidoCocina): string {
  return pedido.mesa ? `Mesa ${pedido.mesa}` : `Para llevar ${pedido.codigo}`;
}

export function minutosEspera(pedido: PedidoCocina, ahora: number): number {
  return Math.max(0, Math.floor((ahora - pedido.enviadoEn) / 60_000));
}
