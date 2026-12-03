import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { PedidoCocina } from './cocina.models';

export interface TableroCocina {
  unidad: string;
  turnoAbierto: boolean;
  zonas: readonly { id: number; nombre: string }[];
  pedidos: readonly PedidoCocina[];
}

@Injectable({ providedIn: 'root' })
export class CocinaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/cocina/atenciones`;
  listar() {
    return this.http.get<TableroCocina>(this.base);
  }
  iniciar(id: number, zonaId?: number) {
    return this.http.post<void>(`${this.base}/${id}/preparacion`, zonaId == null ? {} : { zonaId });
  }
  preparar(id: number, platoId?: number) {
    return this.http.post<void>(
      `${this.base}/${id}/${platoId == null ? 'listo' : `detalles/${platoId}/preparado`}`,
      {},
    );
  }
}
