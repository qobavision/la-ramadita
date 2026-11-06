import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  EMPTY,
  Observable,
  catchError,
  concatMap,
  defer,
  exhaustMap,
  finalize,
  map,
  merge,
  of,
  tap,
  throwError,
} from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { mensajeDeError } from '../../../core/errores/api-error';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { environment } from '../../../../environments/environment';
import {
  BoletaCaja,
  EstadoCaja,
  METODOS_PAGO,
  PartePago,
  PrecuentaCaja,
  SeleccionProducto,
  SesionCaja,
  totalCuenta,
} from './caja.models';

export interface SolicitudCobro {
  cuentaId: number;
  importe: number;
  partes: PartePago[];
  recibido: number;
  productos?: SeleccionProducto[];
  cliente: string;
  documento: string;
}
const vacio = (): EstadoCaja => ({
  cuentas: [],
  cobros: [],
  boletas: [],
  movimientos: [],
  cierres: [],
  turnoAbierto: false,
  caja: { id: 0, unidad: '—', abierta: false, apertura: null, fondo: 0 },
});

/** Estado operativo leído de SQL por la API. El socket invalida; no modifica saldos localmente. */
@Injectable({ providedIn: 'root' })
export class CajaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly identidad = computed(() => {
    const u = this.auth.usuario();
    return u ? [u.id, u.rol, u.funcionActual].join(':') : '';
  });
  private readonly tiempoReal = inject(PedidosTiempoReal);
  private readonly base = `${environment.apiUrl}/caja`;
  private readonly estado = signal<EstadoCaja>(vacio());
  private revision = 0;
  private intento: { firma: string; clave: string } | null = null;
  readonly cargando = signal(true);
  readonly procesando = signal(false);
  readonly errorConexion = signal('');
  readonly aviso = signal('');
  readonly cuentas = computed(() => this.estado().cuentas);
  readonly cobros = computed(() => this.estado().cobros);
  readonly boletas = computed(() => this.estado().boletas);
  readonly caja = computed(() => this.estado().caja);
  readonly turnoAbierto = computed(() => this.estado().turnoAbierto);
  readonly cierres = computed(() => this.estado().cierres);
  readonly fondoActual = computed(() => (this.caja().abierta ? this.caja().fondo : 0));
  readonly movimientos = computed(() =>
    this.caja().abierta ? this.estado().movimientos.filter((m) => m.cajaId === this.caja().id) : [],
  );
  readonly pendientes = computed(() =>
    this.cuentas().filter((c) => c.cobrable !== false && this.saldo(c.id) > 0),
  );
  readonly porCobrar = computed(() => this.pendientes().reduce((s, c) => s + this.saldo(c.id), 0));
  readonly porMetodo = computed(() =>
    METODOS_PAGO.map((metodo) => ({
      metodo,
      importe: !this.caja().abierta
        ? 0
        : this.cobros()
            .filter((c) => c.cajaId === this.caja().id)
            .flatMap((c) => c.partes)
            .filter((p) => p.metodo === metodo)
            .reduce((s, p) => s + p.importe, 0),
    })),
  );
  readonly recaudado = computed(() => this.porMetodo().reduce((s, p) => s + p.importe, 0));
  readonly efectivoEsperado = computed(
    () =>
      this.fondoActual() +
      this.porMetodo()[0].importe +
      this.movimientos().reduce((s, m) => s + (m.tipo === 'Ingreso' ? m.importe : -m.importe), 0),
  );

  constructor() {
    effect((limpiar) => {
      const identidad = this.identidad();
      const usuario = untracked(() => this.auth.usuario());
      this.revision++;
      this.estado.set(vacio());
      this.aviso.set('');
      this.intento = null;
      if (
        !identidad ||
        !usuario ||
        (usuario.rol !== 'ADMINISTRADOR' &&
          usuario.rol !== 'CAJA' &&
          usuario.funcionActual !== 'CAJA')
      ) {
        this.cargando.set(false);
        return;
      }
      this.tiempoReal.activar();
      const s = merge(of(undefined), this.tiempoReal.cambios)
        .pipe(exhaustMap(() => this.recargar().pipe(catchError(() => EMPTY))))
        .subscribe();
      limpiar(() => s.unsubscribe());
    });
  }
  recargar(): Observable<EstadoCaja> {
    return defer(() => {
      const revision = ++this.revision;
      this.cargando.set(true);
      return this.http.get<EstadoCaja>(this.base).pipe(
        tap((e) => {
          if (revision === this.revision) {
            this.estado.set(e);
            this.errorConexion.set('');
          }
        }),
        catchError((e) => {
          if (revision === this.revision) this.errorConexion.set(mensajeDeError(e));
          return throwError(() => e);
        }),
        finalize(() => {
          if (revision === this.revision) this.cargando.set(false);
        }),
      );
    });
  }
  pagosDe(id: number) {
    return this.cobros().filter((c) => c.cuentaId === id);
  }
  saldo(id: number): number {
    const c = this.cuentas().find((c) => c.id === id);
    return c
      ? totalCuenta(c) -
          this.pagosDe(id)
            .flatMap((c) => c.partes)
            .reduce((s, p) => s + p.importe, 0)
      : 0;
  }
  saldoProducto(id: number, productoId: string): number {
    const p = this.cuentas()
      .find((c) => c.id === id)
      ?.productos.find((p) => p.id === productoId);
    return p
      ? p.cantidad * p.precio -
          this.pagosDe(id)
            .flatMap((c) => c.aplicaciones)
            .filter((a) => a.productoId === productoId)
            .reduce((s, a) => s + a.importe, 0)
      : 0;
  }
  cantidadPendiente(id: number, productoId: string): number {
    const p = this.cuentas()
      .find((c) => c.id === id)
      ?.productos.find((p) => p.id === productoId);
    return p && p.precio > 0 ? this.saldoProducto(id, productoId) / p.precio : 0;
  }
  precuenta(id: number) {
    return this.http.get<PrecuentaCaja>(`${this.base}/cuentas/${id}/precuenta`);
  }
  cobrar(datos: SolicitudCobro) {
    const firma = JSON.stringify(datos);
    if (this.intento?.firma !== firma) this.intento = { firma, clave: nuevaClaveOperacion() };
    const clave = this.intento.clave;
    return this.operar(
      this.http
        .post<BoletaCaja>(`${this.base}/cuentas/${datos.cuentaId}/cobros`, {
          ...datos,
          claveOperacion: clave,
        })
        .pipe(
          catchError((e) => {
            if (e instanceof HttpErrorResponse && e.status >= 400 && e.status < 500)
              this.intento = null;
            return throwError(() => e);
          }),
        ),
    ).pipe(tap(() => (this.intento = null)));
  }
  abrir(fondo: number) {
    return this.operar(this.http.post<SesionCaja>(`${this.base}/sesiones`, { fondo }));
  }
  cerrar(contado: number, observacion: string) {
    return this.operar(
      this.http.post<SesionCaja>(`${this.base}/sesiones/${this.caja().id}/cierre`, {
        contado,
        observacion,
      }),
    );
  }
  mover(tipo: 'Ingreso' | 'Egreso', importe: number, motivo: string) {
    return this.operar(
      this.http.post<void>(`${this.base}/sesiones/${this.caja().id}/movimientos`, {
        tipo,
        importe,
        motivo,
      }),
    );
  }
  private operar<T>(peticion: Observable<T>): Observable<T> {
    return defer(() => {
      if (this.procesando()) return throwError(() => new Error('Hay una operación en curso.'));
      this.procesando.set(true);
      return peticion.pipe(
        concatMap((resultado) => this.recargar().pipe(map(() => resultado))),
        finalize(() => this.procesando.set(false)),
      );
    });
  }
}

/** UUID v4 también en HTTP de la LAN, donde crypto.randomUUID requiere contexto seguro. */
export function nuevaClaveOperacion(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
