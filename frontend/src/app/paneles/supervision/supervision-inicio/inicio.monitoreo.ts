import { coincideBusqueda } from '../../../shared/texto/busqueda';
import { EstadoMesaOp, MesaDemo, formatoSoles } from '../datos/supervision.models';

export type FiltroMesasInicio = 'Ocupada' | 'Libre' | 'Por cobrar' | 'Todas';
export type FiltroCajasInicio = 'Todas' | 'Abierta' | 'Cerrada';
export type FiltroCocinaInicio = 'Todos' | 'Nuevo' | 'En preparación' | 'Preparado';
export type EstadoCocinaInicio = 'Nuevo' | 'En preparación' | 'Preparado';

export interface CajaMonitoreo {
  id: number;
  nombre: string;
  zona: string;
  responsable: string;
  horaApertura: string;
  estado: 'Abierta' | 'Cerrada';
  monto: number;
}

export interface PedidoCocinaMonitoreo {
  id: string;
  origen: string;
  mesero: string;
  productos: readonly string[];
  estado: EstadoCocinaInicio;
  tiempo: string;
}

export interface MesaMonitoreo {
  id: number;
  nombre: string;
  zona: string;
  estado: EstadoMesaOp;
  mesero: string | null;
  pedido: string | null;
  tiempo: string | null;
  total: number | null;
}

export function cajasMonitoreoIniciales(): CajaMonitoreo[] {
  return [];
}

export function cocinaMonitoreoInicial(): PedidoCocinaMonitoreo[] {
  return [];
}

export function mesasMonitoreoIniciales(): MesaMonitoreo[] {
  return [];
}

export function mesasMonitoreoDe(mesas: readonly MesaDemo[]): MesaMonitoreo[] {
  return mesas
    .filter((mesa) => mesa.activa)
    .map((mesa) => ({
      id: mesa.id,
      nombre: mesa.nombre,
      zona: mesa.zona,
      estado: mesa.estadoOp,
      mesero: mesa.mesero,
      pedido: mesa.atencion,
      tiempo: mesa.tiempo,
      total: null,
    }));
}

export function resumenProductos(productos: readonly string[]): string {
  if (productos.length === 0) {
    return '—';
  }
  if (productos.length <= 2) {
    return productos.join(' + ');
  }
  return `${productos[0]} + ${productos[1]} +${productos.length - 2} más`;
}

export function resumenMesas(mesas: readonly MesaMonitoreo[]): string {
  const ocupadas = mesas.filter((m) => m.estado === 'Ocupada').length;
  const libres = mesas.filter((m) => m.estado === 'Libre').length;
  return `${ocupadas} ocupadas · ${libres} libres`;
}

export function filtrarMesasMonitoreo(
  mesas: readonly MesaMonitoreo[],
  filtro: FiltroMesasInicio,
  busqueda = '',
): MesaMonitoreo[] {
  return mesas.filter((m) => {
    const estado = filtro === 'Todas' || m.estado === filtro;
    const coincide =
      coincideBusqueda(m.nombre, busqueda) ||
      coincideBusqueda(m.zona, busqueda) ||
      coincideBusqueda(m.mesero, busqueda) ||
      coincideBusqueda(m.pedido, busqueda);
    return estado && coincide;
  });
}

export function filtrarCajasMonitoreo(
  cajas: readonly CajaMonitoreo[],
  filtro: FiltroCajasInicio,
  busqueda = '',
): CajaMonitoreo[] {
  return cajas.filter((c) => {
    const estado = filtro === 'Todas' || c.estado === filtro;
    const coincide =
      coincideBusqueda(String(c.id), busqueda) ||
      coincideBusqueda(`#${c.id}`, busqueda) ||
      coincideBusqueda(c.responsable, busqueda) ||
      coincideBusqueda(c.zona, busqueda);
    return estado && coincide;
  });
}

export function filtrarCocinaMonitoreo(
  pedidos: readonly PedidoCocinaMonitoreo[],
  filtro: FiltroCocinaInicio,
  busqueda = '',
): PedidoCocinaMonitoreo[] {
  return pedidos.filter((p) => {
    const estado = filtro === 'Todos' || p.estado === filtro;
    const coincide =
      coincideBusqueda(p.id, busqueda) ||
      coincideBusqueda(p.origen, busqueda) ||
      coincideBusqueda(p.mesero, busqueda) ||
      p.productos.some((item) => coincideBusqueda(item, busqueda));
    return estado && coincide;
  });
}

export function textoOpcional(valor: string | null | undefined): string {
  return valor?.trim() ? valor : '—';
}

export function totalMesa(mesa: MesaMonitoreo): string {
  return mesa.total == null ? '—' : formatoSoles(mesa.total);
}

export function claseEstadoCajaInicio(estado: CajaMonitoreo['estado']): string {
  return estado === 'Abierta' ? 'sv-estado sv-estado--abierta' : 'sv-estado sv-estado--cerrada';
}

export function claseEstadoCocinaInicio(estado: EstadoCocinaInicio): string {
  if (estado === 'Preparado') {
    return 'sv-estado sv-estado--listo';
  }
  return estado === 'Nuevo' ? 'sv-estado sv-estado--nuevo' : 'sv-estado sv-estado--proceso';
}
