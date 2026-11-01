import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';
import { CartasService } from '../../../carta/cartas.service';
import { mensajeDeError } from '../../../core/errores/api-error';
import {
  AtencionApi,
  AtencionesService,
  PedidoApi,
  PedidoDetalleApi,
} from '../../../pedidos/atenciones.service';
import { TurnosService } from '../../../turnos/turnos.service';
import { ZonasService } from '../../../zonas/zonas.service';
import { CartaDia, MesaDemo } from '../../supervision/datos/supervision.models';
import { ETIQUETA_CATEGORIA, esSinEntrada, precioMenuCriollo } from './mesero.carta';
import {
  AtencionSalon,
  EstadoMesaSalon,
  LineaPedido,
  MesaSalon,
  PlatoCarta,
  pendientesDeEnvio,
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

  private secuencia = 1;
  private cargado = false;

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
          atenciones: this.atencionesApi.listar().pipe(catchError(() => of([] as AtencionApi[]))),
          carta: this.cartasApi.vigente(turno.unidad).pipe(catchError(() => of(null))),
        }),
      ),
      tap(({ mesas, atenciones, carta }) => {
        this.aplicarAtenciones(atenciones);
        this.aplicarMesas(mesas);
        this.carta.set(carta);
        this.asegurarZona();
        this.cargado = true;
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
          const actual = this.atencionDe(mesa.atencionId);
          if (actual) {
            return of(actual);
          }
        }
        return this.atencionesApi.crear({ tipo: 'MESA', mesaId, cantidadComensales: 1 }).pipe(
          tap((api) => this.mergeAtencion(api)),
          switchMap((api) => this.refrescarMesas().pipe(map(() => this.atencionDe(api.atencionId)!))),
          catchError((error) => this.recuperarMesaOcupada(mesaId, error)),
        );
      }),
    );
  }

  abrirAtencion(id: number): Observable<AtencionSalon> {
    return this.asegurarCargado().pipe(
      switchMap(() => {
        const actual = this.atencionDe(id);
        if (actual) {
          return of(actual);
        }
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
    const cliente = nombre.trim();
    const atencion = this.atencionDe(atencionId);
    if (!atencion?.paraLlevar || !cliente) {
      return of(false);
    }
    return this.atencionesApi.actualizar(atencionId, { nombreCliente: cliente }).pipe(
      tap((api) => this.mergeAtencion(api)),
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
      nombre: conEntrada ? `${segundo.nombre} + ${entrada.nombre}` : `${segundo.nombre} · sin entrada`,
      detalle: ETIQUETA_CATEGORIA.criollo,
      precio: precioMenuCriollo(this.carta()),
    });
  }

  agregarPlato(atencionId: number, plato: PlatoCarta, etiqueta: string): void {
    if (plato.agotado) {
      this.avisar(`${plato.nombre} está agotado`);
      return;
    }
    this.agregar(atencionId, {
      productoId: plato.id,
      entradaProductoId: null,
      nombre: plato.nombre,
      detalle: etiqueta,
      precio: plato.precio,
    });
  }

  cambiarCantidad(lineaId: string, delta: number): void {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado !== 'BORRADOR') {
      return;
    }
    const cantidad = linea.cantidad + delta;
    if (cantidad <= 0) {
      this.lineas.update((lista) => lista.filter((l) => l.id !== lineaId));
      return;
    }
    this.patchLinea(lineaId, { cantidad });
  }

  guardarNota(lineaId: string, observacion: string): void {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado !== 'BORRADOR') {
      return;
    }
    this.patchLinea(lineaId, { observacion: observacion.trim() });
  }

  asignarComensal(lineaId: string, comensal: number): void {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado !== 'BORRADOR') {
      return;
    }
    this.patchLinea(lineaId, { comensal });
    const atencion = this.atencionDe(linea.atencionId);
    if (atencion && comensal > atencion.comensales) {
      this.patchAtencion(atencion.id, { comensales: comensal });
      this.persistirComensales(atencion.id);
    }
  }

  enviarACocina(atencionId: number): Observable<number> {
    const pendientes = this.lineasDe(atencionId).filter((l) => l.estado === 'BORRADOR');
    if (pendientes.length === 0) {
      this.avisar('No hay nada nuevo para cocina');
      return of(0);
    }
    return this.atencionesApi
      .crearPedido(atencionId, {
        enviar: true,
        lineas: pendientes.map((l) => ({
          productoId: l.productoId,
          cantidad: l.cantidad,
          observacion: l.observacion || null,
          comensalNumero: l.comensal,
          entradaProductoId: l.entradaProductoId,
        })),
      })
      .pipe(
        tap((pedido) => {
          this.lineas.update((lista) => [
            ...lista.filter((l) => !(l.atencionId === atencionId && l.estado === 'BORRADOR')),
            ...lineasDePedido(atencionId, pedido),
          ]);
          this.avisar(pendientes.length === 1 ? '1 plato a cocina' : `${pendientesDeEnvio(pendientes)} a cocina`);
        }),
        map(() => pendientes.length),
        catchError((error) => {
          this.avisar(mensajeDeError(error, 'No se pudo enviar a cocina'));
          return of(0);
        }),
      );
  }

  anular(lineaId: string): string | null {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado === 'ANULADO') {
      return null;
    }
    if (linea.estado === 'BORRADOR') {
      this.lineas.update((lista) => lista.filter((l) => l.id !== lineaId));
      return 'quitado';
    }
    this.avisar('El plato ya fue enviado. Los cambios se registrarán en un siguiente bloque.');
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
    if (!atencion) {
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
    vibrar();
  }

  private persistirComensales(atencionId: number): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return;
    }
    this.atencionesApi.actualizar(atencionId, { cantidadComensales: atencion.comensales }).subscribe({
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
    const drafts = this.lineas().filter((l) => l.estado === 'BORRADOR');
    this.atenciones.set(lista.map((api) => mapearAtencion(api, activas.get(api.atencionId)?.comensalActivo)));
    const enviadas = lista.flatMap(lineasEnviadasDe);
    const ids = new Set(lista.map((a) => a.atencionId));
    this.lineas.set([...enviadas, ...drafts.filter((d) => ids.has(d.atencionId))]);
  }

  private mergeAtencion(api: AtencionApi): void {
    const actual = this.atencionDe(api.atencionId);
    const mapeada = mapearAtencion(api, actual?.comensalActivo);
    this.atenciones.update((lista) => {
      const resto = lista.filter((a) => a.id !== mapeada.id);
      return [mapeada, ...resto];
    });
    const enviadas = lineasEnviadasDe(api);
    if (enviadas.length > 0) {
      this.lineas.update((lista) => [
        ...lista.filter((l) => !(l.atencionId === mapeada.id && l.estado !== 'BORRADOR')),
        ...enviadas,
      ]);
    }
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
    comensales: api.cantidadComensales ?? 1,
    comensalActivo: comensalActivo ?? 1,
    meseroResponsable: api.meseroResponsable ?? '',
  };
}

function lineasEnviadasDe(atencion: AtencionApi): LineaPedido[] {
  return (atencion.pedidos ?? []).flatMap((pedido) => lineasDePedido(atencion.atencionId, pedido));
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
