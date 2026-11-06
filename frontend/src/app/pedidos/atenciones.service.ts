import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface MesaAtencionApi {
  id: number;
  numero: string;
  zona: string;
}

export interface PedidoDetalleApi {
  id: number;
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  observacion: string | null;
  comensalNumero: number | null;
  estadoItem: string;
  estadoCocina: string;
  padreId: number | null;
  bebida?: boolean;
}

export interface PedidoApi {
  id: number;
  atencionId: number;
  estado: string;
  fechaCreacion: string;
  fechaEnvio: string | null;
  detalles: PedidoDetalleApi[];
}

export interface AtencionApi {
  atencionId: number;
  codigoVisual: string;
  tipo: string;
  mesa: MesaAtencionApi | null;
  nombreCliente: string | null;
  cantidadComensales: number | null;
  horaInicio: string;
  primerEnvioEn?: number | null;
  estado: string;
  meseroResponsable: string;
  pedidos: PedidoApi[];
  total?: number;
}

export interface AtencionRequest {
  tipo: 'MESA' | 'SALON' | 'PARA_LLEVAR';
  mesaId?: number | null;
  nombreCliente?: string | null;
  cantidadComensales?: number | null;
}

export interface LineaPedidoRequest {
  productoId: number;
  cantidad: number;
  observacion?: string | null;
  comensalNumero?: number | null;
  entradaProductoId?: number | null;
}

export interface PedidoRequest {
  enviar: boolean;
  lineas: LineaPedidoRequest[];
}

@Injectable({ providedIn: 'root' })
export class AtencionesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/atenciones`;

  listar(): Observable<AtencionApi[]> {
    return this.http.get<AtencionApi[]>(this.base);
  }

  obtener(id: number): Observable<AtencionApi> {
    return this.http.get<AtencionApi>(`${this.base}/${id}`);
  }

  crear(request: AtencionRequest): Observable<AtencionApi> {
    return this.http.post<AtencionApi>(this.base, request);
  }

  actualizar(
    id: number,
    request: { nombreCliente?: string | null; cantidadComensales?: number },
  ): Observable<AtencionApi> {
    return this.http.patch<AtencionApi>(`${this.base}/${id}`, request);
  }

  crearPedido(atencionId: number, request: PedidoRequest): Observable<PedidoApi> {
    return this.http.post<PedidoApi>(`${this.base}/${atencionId}/pedidos`, request);
  }

  salirDeMesa(id: number): Observable<AtencionApi> {
    return this.http.post<AtencionApi>(`${this.base}/${id}/salida`, {});
  }

  actualizarBorrador(pedidoId: number, request: PedidoRequest): Observable<PedidoApi> {
    return this.http.put<PedidoApi>(`${environment.apiUrl}/pedidos/${pedidoId}`, request);
  }

  enviar(pedidoId: number): Observable<PedidoApi> {
    return this.http.post<PedidoApi>(`${environment.apiUrl}/pedidos/${pedidoId}/envio`, {});
  }

  cancelarLinea(pedidoId: number, detalleId: number): Observable<PedidoApi> {
    return this.http.post<PedidoApi>(
      `${environment.apiUrl}/pedidos/${pedidoId}/detalles/${detalleId}/cancelacion`,
      { motivo: 'Cambio solicitado por el cliente' },
    );
  }
}
