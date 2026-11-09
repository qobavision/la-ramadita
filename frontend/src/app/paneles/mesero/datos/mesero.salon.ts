import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { MeseroAlertas } from './mesero.alertas';
import {
  Observable,
  ReplaySubject,
  Subject,
  catchError,
  concatMap,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { CartasService } from '../../../carta/cartas.service';
import { mensajeDeError } from '../../../core/errores/api-error';
import { normalizarTextoDescriptivo } from '../../../shared/texto/texto-descriptivo';
import {
  AtencionApi,
  AtencionesService,
  PedidoApi,
  PedidoDetalleApi,
  PedidoRequest,
} from '../../../pedidos/atenciones.service';
import { TurnosService } from '../../../turnos/turnos.service';
import { ZonasService } from '../../../zonas/zonas.service';
import { CartaDia, MesaDemo } from '../../supervision/datos/supervision.models';
import { ETIQUETA_CATEGORIA, esSinEntrada, precioMenuCriollo, precioMenuEjecutivo } from './mesero.carta';
import {
  AtencionSalon,
  EstadoMesaSalon,
  LineaPedido,
  MesaSalon,
  PlatoCarta,
  pendientesDeEnvio,
  puedeAnularLinea,
  resumenPorComensal,
  totalDe,
} from './mesero.models';

const ZONA_GUARDADA = 'lr.mesero.zona';

@Injectable({ providedIn: 'root' })
export class MeseroSalon {
  private readonly zonasApi = inject(ZonasService);
  private readonly atencionesApi = inject(AtencionesService);
  private readonly cartasApi = inject(CartasService);
  private readonly turnos = inject(TurnosService);
  private readonly tiempoReal = inject(PedidosTiempoReal);
  private readonly alertas = inject(MeseroAlertas);

  private secuencia = 1;
  private cargado = false;
  private readonly borradores = new Map<number, number>();
  private readonly versiones = new Map<number, number>();
  private readonly cola = new Subject<() => Observable<unknown>>();
  private readonly pendientesPorAtencion = new Map<number, number>();
  private pendientes = 0;
  readonly guardando = signal(false);
  readonly enviando = signal(false);
  private readonly salidas = new Map<number, Observable<boolean>>();

  constructor() {
    this.cola.pipe(concatMap((operacion) => operacion())).subscribe();
    this.tiempoReal.catalogoActualizado.pipe(
      takeUntilDestroyed(),
      switchMap(() => this.cargado && this.carta()
        ? this.cartasApi.vigente(this.carta()!.unidad).pipe(catchError(() => of(null))) : of(null)),
    ).subscribe(carta => { if (carta) this.carta.set(carta); });
    this.tiempoReal.cambios.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.cargado) return;
      // Comparte la cola de escritura: nunca pisa una edición en vuelo con una lectura anterior.
      this.cola.next(() => forkJoin({ atenciones: this.atencionesApi.listar(), mesas: this.zonasApi.cargarMesas() }).pipe(
        tap(({ atenciones, mesas }) => {
          const anteriores = new Map(this.lineas().map((l) => [l.id, l.estado]));
          this.aplicarAtenciones(atenciones);
          this.aplicarMesas(mesas);
          for (const linea of this.lineas()) {
            if (linea.estado === 'PREPARADO' && anteriores.get(linea.id) !== 'PREPARADO') {
              const atencion = this.atencionDe(linea.atencionId);
              this.alertas.platoListo(linea.id, linea.nombre, atencion?.etiqueta ?? '', atencion?.cliente);
            }
          }
        }),
        catchError((error) => {
          this.avisar(mensajeDeError(error, 'No se pudo actualizar el estado de cocina'));
          return of(null);
        }),
      ));
    });
  }

  readonly zonaId = signal<number | null>(leerZona());
  readonly mesas = signal<MesaSalon[]>([]);
  readonly atenciones = signal<AtencionSalon[]>([]);
  readonly lineas = signal<LineaPedido[]>([]);
  readonly carta = signal<CartaDia | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly zonas = computed(() => {
    const vistas = new Map<number, { id: number; nombre: string; cantidad: number }>();
    for (const mesa of this.mesas()) {
      const actual = vistas.get(mesa.zonaId);
      if (actual) {
        actual.cantidad += 1;
      } else {
        vistas.set(mesa.zonaId, { id: mesa.zonaId, nombre: mesa.zona, cantidad: 1 });
      }
    }
    return [...vistas.values()];
  });

  readonly mesasDeZona = computed(() => {
    const zonaId = this.zonaId();
    const mesas = this.mesas();
    if (zonaId == null) {
      return mesas;
    }
    const filtradas = mesas.filter((m) => m.zonaId === zonaId);
    return filtradas.length > 0 ? filtradas : mesas;
  });

  cargar(): Observable<void> {
    return this.turnos.cargarTurno().pipe(
      switchMap((turno) =>
        forkJoin({
          mesas: this.zonasApi.cargarMesas(),
          atenciones: this.atencionesApi.listar(),
          carta: this.cartasApi.vigente(turno.unidad).pipe(catchError(() => of(null))),
        }),
      ),
      tap(({ mesas, atenciones, carta }) => {
        this.aplicarAtenciones(atenciones);
        this.aplicarMesas(mesas);
        this.carta.set(carta);
        this.asegurarZona();
        this.cargado = true;
        this.tiempoReal.activar();
      }),
      map(() => undefined),
    );
  }

  asegurarCargado(): Observable<void> {
    return this.cargado ? of(undefined) : this.cargar();
  }

  elegirZona(zonaId: number): void {
    this.zonaId.set(zonaId);
    localStorage.setItem(ZONA_GUARDADA, String(zonaId));
  }

  mesa(id: number): MesaSalon | undefined {
    return this.mesas().find((m) => m.id === id);
  }

  atencionDe(id: number | null | undefined): AtencionSalon | undefined {
    return id != null ? this.atenciones().find((a) => a.id === id) : undefined;
  }

  lineasDe(atencionId: number): LineaPedido[] {
    return this.lineas().filter((l) => l.atencionId === atencionId);
  }

  totalDe(atencionId: number): number {
    return totalDe(this.lineasDe(atencionId));
  }

  resumenDe(atencionId: number) {
    return resumenPorComensal(this.lineasDe(atencionId));
  }

  abrirMesa(mesaId: number): Observable<AtencionSalon> {
    return this.asegurarCargado().pipe(
      switchMap(() => {
        const mesa = this.mesa(mesaId);
        if (mesa?.atencionId) {
          return this.abrirAtencion(mesa.atencionId);
        }
        if (mesa && mesa.estado !== 'LIBRE') {
          this.avisar('Esta mesa está a cargo de otro mesero');
          return throwError(() => new Error('Atención no accesible'));
        }
        return this.atencionesApi.crear({ tipo: 'MESA', mesaId, cantidadComensales: 1 }).pipe(
          tap((api) => this.mergeAtencion(api)),
          switchMap((api) =>
            this.refrescarMesas().pipe(map(() => this.atencionDe(api.atencionId)!)),
          ),
          catchError((error) => this.recuperarMesaOcupada(mesaId, error)),
        );
      }),
    );
  }

  abrirAtencion(id: number): Observable<AtencionSalon> {
    return this.asegurarCargado().pipe(
      switchMap(() => {
        // Con cambios en vuelo se conserva la edición local hasta que se guarde.
        const actual = this.atencionDe(id);
        if (actual && this.tieneCambiosPendientes(id)) return of(actual);
        return this.atencionesApi.obtener(id).pipe(
          tap((api) => this.mergeAtencion(api)),
          map((api) => this.atencionDe(api.atencionId)!),
        );
      }),
    );
  }

  nuevoLlevar(): Observable<AtencionSalon> {
    return this.asegurarCargado().pipe(
      switchMap(() =>
        this.atencionesApi.crear({ tipo: 'PARA_LLEVAR', cantidadComensales: 1 }).pipe(
          tap((api) => this.mergeAtencion(api)),
          map((api) => this.atencionDe(api.atencionId)!),
        ),
      ),
    );
  }

  nombrarLlevar(atencionId: number, nombre: string): Observable<boolean> {
    const cliente = normalizarTextoDescriptivo(nombre);
    const atencion = this.atencionDe(atencionId);
    if (!atencion?.paraLlevar || !cliente) {
      return of(false);
    }
    return this.atencionesApi.actualizar(atencionId, { nombreCliente: cliente }).pipe(
      tap((api) => this.mergeAtencion(api, false)),
      map(() => true),
      catchError((error) => {
        this.avisar(mensajeDeError(error, 'No se pudo guardar el nombre'));
        return of(false);
      }),
    );
  }

  elegirComensal(atencionId: number, numero: number): void {
    this.patchAtencion(atencionId, {
      comensalActivo: numero,
      comensales: Math.max(numero, this.atencionDe(atencionId)?.comensales ?? 1),
    });
    this.persistirComensales(atencionId);
  }

  agregarComensal(atencionId: number): number {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return 1;
    }
    const numero = atencion.comensales + 1;
    this.patchAtencion(atencionId, { comensales: numero, comensalActivo: numero });
    this.persistirComensales(atencionId);
    return numero;
  }

  agregarCriollo(atencionId: number, segundo: PlatoCarta, entrada: PlatoCarta): void {
    if (segundo.agotado || (!esSinEntrada(entrada) && entrada.agotado)) {
      this.avisar('Ese producto está agotado');
      return;
    }
    const conEntrada = !esSinEntrada(entrada);
    this.agregar(atencionId, {
      productoId: segundo.id,
      entradaProductoId: conEntrada ? entrada.id : null,
      nombre: conEntrada
        ? `${segundo.nombre} + ${entrada.nombre}`
        : `${segundo.nombre} · sin entrada`,
      detalle: ETIQUETA_CATEGORIA.criollo,
      precio: precioMenuCriollo(this.carta()),
    });
  }

  agregarPlato(atencionId: number, plato: PlatoCarta, etiqueta: string): void {
    if (plato.agotado) {
      this.avisar(`${plato.nombre} está agotado`);
      return;
    }
    const precio =
      etiqueta === ETIQUETA_CATEGORIA.ejecutivo
        ? precioMenuEjecutivo(this.carta()) || plato.precio
        : plato.precio;
    this.agregar(atencionId, {
      productoId: plato.id,
      entradaProductoId: null,
      nombre: plato.nombre,
      detalle: etiqueta,
      precio,
    });
  }

  cambiarCantidad(lineaId: string, delta: number): void {
    const linea = this.linea(lineaId);
    if (
      !linea ||
      linea.estado !== 'BORRADOR' ||
      this.enviando() ||
      this.salidas.has(linea.atencionId)
    ) {
      return;
    }
    const cantidad = linea.cantidad + delta;
    if (cantidad <= 0) {
      this.lineas.update((lista) => lista.filter((l) => l.id !== lineaId));
      this.persistirBorrador(linea.atencionId);
      return;
    }
    this.patchLinea(lineaId, { cantidad });
    this.persistirBorrador(linea.atencionId);
  }

  guardarNota(lineaId: string, observacion: string): void {
    const linea = this.linea(lineaId);
    if (
      !linea ||
      linea.estado !== 'BORRADOR' ||
      this.enviando() ||
      this.salidas.has(linea.atencionId)
    ) {
      return;
    }
    this.patchLinea(lineaId, { observacion: observacion.trim() });
    this.persistirBorrador(linea.atencionId);
  }

  asignarComensal(lineaId: string, comensal: number): void {
    const linea = this.linea(lineaId);
    if (
      !linea ||
      linea.estado !== 'BORRADOR' ||
      this.enviando() ||
      this.salidas.has(linea.atencionId)
    ) {
      return;
    }
    this.patchLinea(lineaId, { comensal });
    this.persistirBorrador(linea.atencionId);
    const atencion = this.atencionDe(linea.atencionId);
    if (atencion && comensal > atencion.comensales) {
      this.patchAtencion(atencion.id, { comensales: comensal });
      this.persistirComensales(atencion.id);
    }
  }

  enviarACocina(atencionId: number): Observable<number> {
    if (this.enviando() || this.salidas.has(atencionId)) return of(0);
    const pendientes = this.lineasDe(atencionId).filter((l) => l.estado === 'BORRADOR');
    if (pendientes.length === 0) {
      this.avisar('No hay nada nuevo para cocina');
      return of(0);
    }
    const resultado = new ReplaySubject<number>(1);
    const request = this.requestBorrador(atencionId);
    this.enviando.set(true);
    this.encolar(atencionId, () =>
      this.guardarBorrador(atencionId, request).pipe(
        switchMap((pedido) => this.atencionesApi.enviar(pedido.id)),
        tap((pedido) => {
          this.borradores.delete(atencionId);
          const atencion = this.atencionDe(atencionId);
          if (atencion && atencion.envioCocinaEn == null) {
            this.patchAtencion(atencionId, { envioCocinaEn: instanteUtc(pedido.fechaEnvio) });
          }
          this.lineas.update((lista) => [
            ...lista.filter((l) => !(l.atencionId === atencionId && l.estado === 'BORRADOR')),
            ...lineasDePedido(atencionId, pedido),
          ]);
          this.avisar(
            pendientes.length === 1
              ? '1 plato a cocina'
              : `${pendientesDeEnvio(pendientes)} a cocina`,
          );
        }),
        map(() => pendientes.length),
        catchError((error) => {
          this.avisar(mensajeDeError(error, 'No se pudo enviar a cocina'));
          return of(0);
        }),
        tap((cantidad) => resultado.next(cantidad)),
        finalize(() => {
          this.enviando.set(false);
          resultado.complete();
        }),
      ),
    );
    return resultado.asObservable();
  }

  salirDeMesa(atencionId: number): Observable<boolean> {
    const pendiente = this.salidas.get(atencionId);
    if (pendiente) return pendiente;
    const atencion = this.atencionDe(atencionId);
    // Con productos locales se conserva la atención aunque aún se estén guardando.
    if (!atencion || this.lineasDe(atencionId).some((l) => l.estado !== 'ANULADO')) {
      return of(true);
    }

    const resultado = new ReplaySubject<boolean>(1);
    const salida = resultado.asObservable();
    this.salidas.set(atencionId, salida);
    this.encolar(atencionId, () =>
      this.atencionesApi.salirDeMesa(atencionId).pipe(
        tap((api) => {
          if (api.estado === 'CERRADA') {
            this.atenciones.update((lista) => lista.filter((a) => a.id !== atencionId));
            this.lineas.update((lista) => lista.filter((l) => l.atencionId !== atencionId));
            this.borradores.delete(atencionId);
            this.mesas.update((lista) =>
              lista.map((m) =>
                m.atencionId === atencionId ? { ...m, estado: 'LIBRE', atencionId: null } : m,
              ),
            );
          } else {
            this.mergeAtencion(api, true, false);
          }
        }),
        map(() => true),
        catchError((error) => {
          this.avisar(
            mensajeDeError(error, 'No se pudo comprobar la salida del pedido. Reintenta'),
          );
          return of(false);
        }),
        tap((permitir) => resultado.next(permitir)),
        finalize(() => {
          this.salidas.delete(atencionId);
          resultado.complete();
        }),
      ),
    );
    return salida;
  }

  anular(lineaId: string): string | null {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado === 'ANULADO' || this.enviando()) {
      return null;
    }
    if (linea.estado === 'BORRADOR') {
      this.lineas.update((lista) => lista.filter((l) => l.id !== lineaId));
      this.persistirBorrador(linea.atencionId);
      return 'quitado';
    }
    if (!puedeAnularLinea(linea)) {
      this.avisar('El pedido ya está en preparación o listo y no se puede anular');
      return null;
    }
    if (linea.pedidoId != null) {
      this.encolar(linea.atencionId, () =>
        this.atencionesApi.cancelarLinea(linea.pedidoId!, Number(linea.id.slice(2))).pipe(
          tap((pedido) => {
            this.lineas.update((lista) => [
              ...lista.filter((l) => l.pedidoId !== pedido.id),
              ...lineasDePedido(linea.atencionId, pedido),
            ]);
            this.avisar('Plato cancelado. Puedes agregar el reemplazo');
          }),
          catchError((error) => {
            this.avisar(mensajeDeError(error, 'No se pudo cancelar el plato'));
            return of(null);
          }),
        ),
      );
    }
    return null;
  }

  private agregar(
    atencionId: number,
    datos: {
      productoId: number;
      entradaProductoId: number | null;
      nombre: string;
      detalle: string;
      precio: number;
    },
  ): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion || this.enviando() || this.salidas.has(atencionId)) {
      return;
    }
    const linea: LineaPedido = {
      id: `d-${this.secuencia++}`,
      atencionId,
      pedidoId: null,
      productoId: datos.productoId,
      entradaProductoId: datos.entradaProductoId,
      comensal: atencion.comensalActivo,
      nombre: datos.nombre,
      detalle: datos.detalle,
      precio: datos.precio,
      cantidad: 1,
      observacion: '',
      estado: 'BORRADOR',
    };
    this.lineas.update((lista) => [...lista, linea]);
    this.persistirBorrador(atencionId);
    vibrar();
  }

  private requestBorrador(atencionId: number): PedidoRequest {
    return {
      enviar: false,
      lineas: this.lineasDe(atencionId)
        .filter((l) => l.estado === 'BORRADOR')
        .map((l) => ({
          productoId: l.productoId,
          cantidad: l.cantidad,
          observacion: l.observacion || null,
          comensalNumero: l.comensal,
          entradaProductoId: l.entradaProductoId,
        })),
    };
  }

  private guardarBorrador(atencionId: number, request: PedidoRequest): Observable<PedidoApi> {
    const id = this.borradores.get(atencionId);
    return (
      id == null
        ? this.atencionesApi.crearPedido(atencionId, request)
        : this.atencionesApi.actualizarBorrador(id, request)
    ).pipe(tap((pedido) => this.borradores.set(atencionId, pedido.id)));
  }

  private persistirBorrador(atencionId: number): void {
    const version = (this.versiones.get(atencionId) ?? 0) + 1;
    this.versiones.set(atencionId, version);
    const request = this.requestBorrador(atencionId);
    this.encolar(atencionId, () =>
      this.guardarBorrador(atencionId, request).pipe(
        tap((pedido) => {
          if (this.versiones.get(atencionId) !== version) return;
          const locales = this.lineasDe(atencionId).filter((l) => l.estado === 'BORRADOR');
          const guardadas = lineasDePedido(atencionId, pedido).map((l, i) => ({
            ...l,
            id: locales[i]?.id ?? l.id,
            detalle: locales[i]?.detalle ?? '',
          }));
          this.lineas.update((lista) => [
            ...lista.filter((l) => !(l.atencionId === atencionId && l.estado === 'BORRADOR')),
            ...guardadas,
          ]);
        }),
        catchError((error) => {
          this.avisar(mensajeDeError(error, 'Borrador sin guardar. Reintenta antes de salir'));
          return of(null);
        }),
      ),
    );
  }

  private encolar(atencionId: number, operacion: () => Observable<unknown>): void {
    this.pendientes++;
    this.pendientesPorAtencion.set(
      atencionId,
      (this.pendientesPorAtencion.get(atencionId) ?? 0) + 1,
    );
    this.guardando.set(true);
    this.cola.next(() =>
      operacion().pipe(
        finalize(() => {
          this.pendientes--;
          const restantes = (this.pendientesPorAtencion.get(atencionId) ?? 1) - 1;
          if (restantes > 0) this.pendientesPorAtencion.set(atencionId, restantes);
          else this.pendientesPorAtencion.delete(atencionId);
          this.guardando.set(this.pendientes > 0);
        }),
      ),
    );
  }

  private tieneCambiosPendientes(atencionId: number): boolean {
    return this.pendientesPorAtencion.has(atencionId);
  }

  private persistirComensales(atencionId: number): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return;
    }
    this.atencionesApi
      .actualizar(atencionId, { cantidadComensales: atencion.comensales })
      .subscribe({
        error: (error) => this.avisar(mensajeDeError(error, 'No se pudo guardar los comensales')),
      });
  }

  private recuperarMesaOcupada(mesaId: number, error: unknown): Observable<AtencionSalon> {
    return this.atencionesApi.listar().pipe(
      tap((lista) => {
        this.aplicarAtenciones(lista);
        this.aplicarMesas(this.zonasApi.mesas());
      }),
      switchMap(() => {
        const existente = this.atenciones().find((a) => a.mesaId === mesaId);
        if (existente) {
          return of(existente);
        }
        this.avisar(mensajeDeError(error, 'No se pudo abrir la mesa'));
        return throwError(() => error);
      }),
    );
  }

  private refrescarMesas(): Observable<MesaDemo[]> {
    return this.zonasApi.cargarMesas().pipe(tap((mesas) => this.aplicarMesas(mesas)));
  }

  private aplicarAtenciones(lista: AtencionApi[]): void {
    const activas = new Map(this.atenciones().map((a) => [a.id, a]));
    this.atenciones.set(
      lista.map((api) => mapearAtencion(api, activas.get(api.atencionId)?.comensalActivo)),
    );
    lista
      .filter((api) => !this.tieneCambiosPendientes(api.atencionId))
      .forEach((api) => this.registrarBorrador(api));
    const locales = this.lineas().filter((l) => l.estado === 'BORRADOR');
    this.lineas.set(
      lista.flatMap((api) => {
        const lineas = lineasEnviadasDe(api);
        return this.tieneCambiosPendientes(api.atencionId)
          ? [
              ...lineas.filter((l) => l.estado !== 'BORRADOR'),
              ...locales.filter((l) => l.atencionId === api.atencionId),
            ]
          : lineas;
      }),
    );
  }

  private mergeAtencion(
    api: AtencionApi,
    incluirPedidos = true,
    conservarBorrador = this.tieneCambiosPendientes(api.atencionId),
  ): void {
    const actual = this.atencionDe(api.atencionId);
    const mapeada = mapearAtencion(api, actual?.comensalActivo);
    this.atenciones.update((lista) => {
      const resto = lista.filter((a) => a.id !== mapeada.id);
      return [mapeada, ...resto];
    });
    if (!incluirPedidos) return;
    if (!conservarBorrador) this.registrarBorrador(api);
    this.lineas.update((lista) => [
      ...lista.filter((l) => l.atencionId !== mapeada.id),
      ...(conservarBorrador
        ? [
            ...lineasEnviadasDe(api).filter((l) => l.estado !== 'BORRADOR'),
            ...lista.filter((l) => l.atencionId === mapeada.id && l.estado === 'BORRADOR'),
          ]
        : lineasEnviadasDe(api)),
    ]);
  }

  private registrarBorrador(api: AtencionApi): void {
    const borrador = api.pedidos.find((p) => p.estado === 'BORRADOR');
    if (borrador) this.borradores.set(api.atencionId, borrador.id);
    else this.borradores.delete(api.atencionId);
  }

  private aplicarMesas(mesas: MesaDemo[]): void {
    const atenciones = this.atenciones();
    this.mesas.set(
      mesas
        .filter((m) => m.activa)
        .map((m) => {
          const atencion = atenciones.find((a) => a.mesaId === m.id);
          return {
            id: m.id,
            zonaId: m.zonaId,
            zona: m.zona,
            numero: m.numero ?? extraerNumero(m.nombre),
            estado: estadoDesdeOp(m.estadoOp),
            atencionId: atencion?.id ?? null,
          };
        }),
    );
  }

  private asegurarZona(): void {
    const zonas = this.zonas();
    if (zonas.length === 0) {
      return;
    }
    if (!zonas.some((z) => z.id === this.zonaId())) {
      this.zonaId.set(zonas[0].id);
    }
  }

  private linea(id: string): LineaPedido | undefined {
    return this.lineas().find((l) => l.id === id);
  }

  private patchAtencion(id: number, cambio: Partial<AtencionSalon>): void {
    this.atenciones.update((lista) => lista.map((a) => (a.id === id ? { ...a, ...cambio } : a)));
  }

  private patchLinea(id: string, cambio: Partial<LineaPedido>): void {
    this.lineas.update((lista) => lista.map((l) => (l.id === id ? { ...l, ...cambio } : l)));
  }

  avisar(texto: string): void {
    this.aviso.set(texto);
    window.setTimeout(() => {
      if (this.aviso() === texto) {
        this.aviso.set(null);
      }
    }, 1800);
  }
}

function mapearAtencion(api: AtencionApi, comensalActivo = 1): AtencionSalon {
  const paraLlevar = api.tipo === 'PARA_LLEVAR';
  const cliente = api.nombreCliente?.trim() ?? '';
  return {
    id: api.atencionId,
    mesaId: api.mesa?.id ?? null,
    paraLlevar,
    etiqueta: paraLlevar
      ? cliente || 'Para llevar'
      : api.mesa
        ? `Mesa ${api.mesa.numero} · ${api.mesa.zona}`
        : 'Mesa',
    cliente,
    codigo: api.codigoVisual,
    abiertaEn: Date.parse(api.horaInicio) || Date.now(),
    envioCocinaEn: api.primerEnvioEn ?? (api.pedidos ?? []).reduce<number | null>((primero, pedido) => {
      const enviado = instanteUtc(pedido.fechaEnvio);
      return enviado == null ? primero : primero == null ? enviado : Math.min(primero, enviado);
    }, null),
    comensales: api.cantidadComensales ?? 1,
    comensalActivo: comensalActivo ?? 1,
    meseroResponsable: api.meseroResponsable ?? '',
  };
}

function lineasEnviadasDe(atencion: AtencionApi): LineaPedido[] {
  return (atencion.pedidos ?? []).flatMap((pedido) => lineasDePedido(atencion.atencionId, pedido));
}

function instanteUtc(fecha: string | null | undefined): number | null {
  if (!fecha) return null;
  const instante = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(fecha) ? fecha : `${fecha}Z`);
  return Number.isFinite(instante) ? instante : null;
}

function lineasDePedido(atencionId: number, pedido: PedidoApi): LineaPedido[] {
  const detalles = pedido.detalles ?? [];
  const hijos = new Map<number, PedidoDetalleApi[]>();
  for (const detalle of detalles) {
    if (detalle.padreId != null) {
      const grupo = hijos.get(detalle.padreId) ?? [];
      grupo.push(detalle);
      hijos.set(detalle.padreId, grupo);
    }
  }
  return detalles
    .filter((detalle) => detalle.padreId == null)
    .map((detalle) => {
      const entrada = (hijos.get(detalle.id) ?? [])[0];
      return {
        id: `p-${detalle.id}`,
        atencionId,
        pedidoId: pedido.id,
        productoId: detalle.productoId,
        entradaProductoId: entrada?.productoId ?? null,
        comensal: detalle.comensalNumero ?? 1,
        nombre: entrada ? `${detalle.nombre} + ${entrada.nombre}` : detalle.nombre,
        detalle: '',
        precio: Number(detalle.precioUnitario),
        cantidad: detalle.cantidad,
        observacion: detalle.observacion ?? '',
        estado: estadoLineaDe(pedido.estado, detalle),
        pedidoConfirmado: pedido.estado === 'PREPARADO',
        bebida: detalle.bebida ?? false,
      } satisfies LineaPedido;
    });
}

function estadoLineaDe(estadoPedido: string, detalle: PedidoDetalleApi): LineaPedido['estado'] {
  if (detalle.estadoItem === 'CANCELADO') {
    return 'ANULADO';
  }
  if (detalle.estadoCocina === 'PREPARADO') {
    return 'PREPARADO';
  }
  if (estadoPedido === 'BORRADOR') {
    return 'BORRADOR';
  }
  if (estadoPedido === 'EN_PREPARACION' || detalle.estadoCocina === 'EN_PREPARACION') return 'EN_PREPARACION';
  return 'EN_COCINA';
}

function estadoDesdeOp(estado: MesaDemo['estadoOp']): EstadoMesaSalon {
  if (estado === 'Libre') {
    return 'LIBRE';
  }
  if (estado === 'Por cobrar') {
    return 'CUENTA';
  }
  return 'OCUPADA';
}

function extraerNumero(nombre: string): string {
  const match = nombre.match(/\d+/);
  return match ? match[0] : nombre;
}

function leerZona(): number | null {
  try {
    const valor = Number(localStorage.getItem(ZONA_GUARDADA));
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  } catch {
    return null;
  }
}

function vibrar(): void {
  try {
    navigator.vibrate?.(12);
  } catch {
    /* el navegador de escritorio no vibra */
  }
}
