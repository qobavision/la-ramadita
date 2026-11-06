import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CajaMonitoreo, MesaMonitoreo, PedidoCocinaMonitoreo } from './inicio.monitoreo';

export interface OperacionDia {
  pedidosEnCurso: number;
  pedidosAtendidos: number;
  ventas: number;
  cajas: CajaMonitoreo[];
  cocina: PedidoCocinaMonitoreo[];
  mesas: MesaMonitoreo[];
}

@Injectable({ providedIn: 'root' })
export class OperacionService {
  private readonly http = inject(HttpClient);

  cargar(): Observable<OperacionDia> {
    return this.http.get<OperacionDia>(`${environment.apiUrl}/supervision/operacion`);
  }
}
