import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../environments/environment';

/** El socket invalida la vista; los datos siempre se leen por la API autorizada. */
@Injectable({ providedIn: 'root' })
export class PedidosTiempoReal {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly activo = signal(false);
  private readonly identidad = computed(() => {
    const u = this.auth.usuario();
    return u ? [u.id, u.rol, u.funcionActual].join(':') : '';
  });
  private readonly eventos = new Subject<void>();
  private readonly catalogo = new Subject<void>();
  readonly catalogoActualizado = this.catalogo.asObservable();
  private readonly cierre = new Subject<void>();
  readonly cambios = this.eventos.asObservable();
  readonly cierrePreparado = this.cierre.asObservable();
  readonly conectado = signal(false);

  constructor() {
    effect((limpiar) => {
      if (!this.activo() || !this.identidad()) return;
      let cerrado = false;
      let socket: WebSocket | undefined;
      let reintento: ReturnType<typeof setTimeout> | undefined;
      let espera = 1000;
      let peticion: Subscription | undefined;
      const conectar = () => {
        peticion = this.http
          .post<{ ticket: string }>(`${environment.apiUrl}/pedidos/eventos/conexion`, {})
          .subscribe({
            next: ({ ticket }) => {
              if (cerrado) return;
              const url = new URL(environment.apiUrl, document.baseURI);
              url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
              url.pathname = '/ws/pedidos';
              url.search = new URLSearchParams({ ticket }).toString();
              socket = new WebSocket(url);
              socket.onopen = () => {
                if (!cerrado) {
                  espera = 1000;
                  this.conectado.set(true);
                  this.catalogo.next();
                }
              };
              socket.onmessage = (evento) => {
                if (cerrado) return;
                const tipo = tipoDeAviso(evento.data);
                if (tipo === 'CATALOGO_ACTUALIZADO') this.catalogo.next();
                if (tipo === 'TURNO_EN_CIERRE') this.cierre.next();
                if (tipo === 'PEDIDOS_ACTUALIZADOS' || tipo === 'TURNO_EN_CIERRE') this.eventos.next();
              };
              socket.onclose = () => {
                if (!cerrado) {
                  this.conectado.set(false);
                  reconectar();
                }
              };
              socket.onerror = () => socket?.close();
            },
            error: () => reconectar(),
          });
      };
      const reconectar = () => {
        if (cerrado) return;
        reintento = setTimeout(() => conectar(), espera);
        espera = Math.min(espera * 2, 20_000);
      };
      conectar();
      limpiar(() => {
        cerrado = true;
        peticion?.unsubscribe();
        clearTimeout(reintento);
        socket?.close();
        this.conectado.set(false);
      });
    });
  }

  activar(): void {
    this.activo.set(true);
  }
}

function tipoDeAviso(dato: unknown): string {
  if (typeof dato !== 'string') return '';
  try {
    const cuerpo = JSON.parse(dato) as { tipo?: string };
    return cuerpo.tipo ?? '';
  } catch {
    return '';
  }
}
