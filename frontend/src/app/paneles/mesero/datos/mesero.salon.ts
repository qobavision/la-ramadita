import { Injectable, computed, signal } from '@angular/core';
import { ENTRADAS_CRIOLLO, ETIQUETA_CATEGORIA, PRECIO_CRIOLLO, esSinEntrada, precioCriollo } from './mesero.carta';
import {
  AtencionSalon,
  EstadoMesaSalon,
  LineaPedido,
  MesaSalon,
  PisoId,
  PlatoCarta,
  claveMesa,
  pendientesDeEnvio,
  resumenPorComensal,
  totalDe,
} from './mesero.models';

const PISO_GUARDADO = 'lr.mesero.piso';

/**
 * Salón y pedidos del mesero en memoria. Sirve para probar el flujo en el
 * celular antes de conectar backend. Al recargar la página se pierde.
 */
@Injectable({ providedIn: 'root' })
export class MeseroSalon {
  private secuencia = 1;

  readonly piso = signal<PisoId>(leerPiso());
  readonly mesas = signal<MesaSalon[]>(crearMesas());
  readonly atenciones = signal<AtencionSalon[]>([]);
  readonly lineas = signal<LineaPedido[]>([]);
  readonly aviso = signal<string | null>(null);

  readonly mesasDelPiso = computed(() => this.mesas().filter((m) => m.piso === this.piso()));

  constructor() {
    this.sembrarEjemplos();
  }

  elegirPiso(piso: PisoId): void {
    this.piso.set(piso);
    localStorage.setItem(PISO_GUARDADO, String(piso));
  }

  mesa(piso: PisoId, numero: number): MesaSalon | undefined {
    return this.mesas().find((m) => m.id === claveMesa(piso, numero));
  }

  atencionDe(id: string | null | undefined): AtencionSalon | undefined {
    return id ? this.atenciones().find((a) => a.id === id) : undefined;
  }

  lineasDe(atencionId: string): LineaPedido[] {
    return this.lineas().filter((l) => l.atencionId === atencionId);
  }

  totalDe(atencionId: string): number {
    return totalDe(this.lineasDe(atencionId));
  }

  resumenDe(atencionId: string) {
    return resumenPorComensal(this.lineasDe(atencionId));
  }

  /** Libera la mesa o reabre la atención existente. */
  abrirMesa(piso: PisoId, numero: number): AtencionSalon {
    const mesa = this.mesa(piso, numero);
    if (!mesa) {
      throw new Error('Mesa no encontrada');
    }
    if (mesa.atencionId) {
      const actual = this.atencionDe(mesa.atencionId);
      if (actual) {
        return actual;
      }
    }
    const atencion = this.nuevaAtencion(mesa.id, false, `Piso ${piso} · Mesa ${numero}`);
    this.patchMesa(mesa.id, { estado: 'OCUPADA', atencionId: atencion.id });
    return atencion;
  }

  nuevoLlevar(nombre = ''): AtencionSalon {
    const cliente = nombre.trim();
    const atencion = this.nuevaAtencion(`llevar-${this.siguiente()}`, true, cliente || 'Para llevar', cliente);
    return atencion;
  }

  nombrarLlevar(atencionId: string, nombre: string): boolean {
    const cliente = nombre.trim();
    const atencion = this.atencionDe(atencionId);
    if (!atencion?.paraLlevar || !cliente) {
      return false;
    }
    this.patchAtencion(atencionId, { cliente, etiqueta: cliente });
    return true;
  }

  elegirComensal(atencionId: string, numero: number): void {
    this.patchAtencion(atencionId, { comensalActivo: numero, comensales: Math.max(numero, this.atencionDe(atencionId)?.comensales ?? 1) });
  }

  agregarComensal(atencionId: string): number {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return 1;
    }
    const numero = atencion.comensales + 1;
    this.patchAtencion(atencionId, { comensales: numero, comensalActivo: numero });
    return numero;
  }

  agregarCriollo(atencionId: string, segundo: PlatoCarta, entrada: PlatoCarta): void {
    const conEntrada = !esSinEntrada(entrada);
    this.agregar(atencionId, {
      nombre: conEntrada ? `${segundo.nombre} + ${entrada.nombre}` : `${segundo.nombre} · sin entrada`,
      detalle: ETIQUETA_CATEGORIA.criollo,
      precio: precioCriollo(conEntrada),
    });
  }

  agregarPlato(atencionId: string, plato: PlatoCarta, etiqueta: string): void {
    if (plato.agotado) {
      this.avisar(`${plato.nombre} está agotado`);
      return;
    }
    this.agregar(atencionId, {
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
    if (!linea || linea.estado === 'ANULADO' || linea.estado === 'PREPARADO') {
      return;
    }
    this.patchLinea(lineaId, { observacion: observacion.trim() });
  }

  asignarComensal(lineaId: string, comensal: number): void {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado === 'ANULADO') {
      return;
    }
    this.patchLinea(lineaId, { comensal });
    const atencion = this.atencionDe(linea.atencionId);
    if (atencion && comensal > atencion.comensales) {
      this.patchAtencion(atencion.id, { comensales: comensal });
    }
  }

  enviarACocina(atencionId: string): number {
    const pendientes = this.lineasDe(atencionId).filter((l) => l.estado === 'BORRADOR');
    if (pendientes.length === 0) {
      this.avisar('No hay nada nuevo para cocina');
      return 0;
    }
    const ids = new Set(pendientes.map((p) => p.id));
    this.lineas.update((lista) =>
      lista.map((l) => {
        if (!ids.has(l.id)) {
          return l;
        }
        return { ...l, estado: l.detalle === ETIQUETA_CATEGORIA.bebidas ? 'PREPARADO' : 'EN_COCINA' };
      }),
    );
    const aCocina = pendientes.filter((l) => l.detalle !== ETIQUETA_CATEGORIA.bebidas);
    if (aCocina.length === 0) {
      this.avisar(pendientes.length === 1 ? 'Bebida lista' : 'Bebidas listas');
    } else {
      this.avisar(aCocina.length === 1 ? '1 plato a cocina' : `${pendientesDeEnvio(aCocina)} a cocina`);
    }
    return pendientes.length;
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
    if (linea.estado === 'PREPARADO') {
      this.patchLinea(lineaId, { estado: 'ANULADO' });
      this.avisar('Plato anulado. Ya había salido de cocina.');
      return 'preparado';
    }
    this.patchLinea(lineaId, { estado: 'ANULADO' });
    this.avisar('Cambio enviado a cocina');
    return 'cocina';
  }

  simularPreparado(lineaId: string): void {
    const linea = this.linea(lineaId);
    if (!linea || linea.estado !== 'EN_COCINA') {
      return;
    }
    this.patchLinea(lineaId, { estado: 'PREPARADO' });
    this.avisar(`${linea.nombre} listo`);
  }

  pedirCuenta(atencionId: string): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return;
    }
    if (this.lineasDe(atencionId).some((l) => l.estado === 'BORRADOR')) {
      this.avisar('Todavía hay platos sin enviar a cocina');
    }
    if (!atencion.paraLlevar) {
      this.patchMesa(atencion.mesaId, { estado: 'CUENTA' });
    }
    this.avisar('Cuenta lista. Avisa a caja.');
  }

  simularCobro(atencionId: string): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return;
    }
    if (atencion.paraLlevar) {
      this.patchAtencion(atencionId, { pagado: true });
      this.avisar('Pedido pagado');
      return;
    }
    this.patchMesa(atencion.mesaId, { estado: 'LIBRE', atencionId: null });
    this.atenciones.update((lista) => lista.filter((a) => a.id !== atencionId));
    this.lineas.update((lista) => lista.filter((l) => l.atencionId !== atencionId));
    this.avisar('Mesa libre');
  }

  private agregar(atencionId: string, datos: { nombre: string; detalle: string; precio: number }): void {
    const atencion = this.atencionDe(atencionId);
    if (!atencion) {
      return;
    }
    const linea: LineaPedido = {
      id: `l-${this.siguiente()}`,
      atencionId,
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

  private nuevaAtencion(mesaId: string, paraLlevar: boolean, etiqueta: string, cliente = ''): AtencionSalon {
    const atencion: AtencionSalon = {
      id: `a-${this.siguiente()}`,
      mesaId,
      paraLlevar,
      etiqueta,
      cliente,
      codigo: this.siguienteCodigo(),
      pagado: false,
      abiertaEn: Date.now(),
      comensales: 1,
      comensalActivo: 1,
    };
    this.atenciones.update((lista) => [...lista, atencion]);
    return atencion;
  }

  private linea(id: string): LineaPedido | undefined {
    return this.lineas().find((l) => l.id === id);
  }

  private patchMesa(id: string, cambio: Partial<MesaSalon>): void {
    this.mesas.update((lista) => lista.map((m) => (m.id === id ? { ...m, ...cambio } : m)));
  }

  private patchAtencion(id: string, cambio: Partial<AtencionSalon>): void {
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

  private siguiente(): number {
    return this.secuencia++;
  }

  private siguienteCodigo(): number {
    return this.atenciones().length + 1;
  }

  private sembrarEjemplos(): void {
    this.ejemploMesa(1, 2, 'esperando', 7);
    this.ejemploMesa(1, 3, 'ocupada', 3);
    this.ejemploMesa(1, 6, 'cobrar', 21);
    this.ejemploMesa(2, 2, 'esperando', 11);
    this.ejemploMesa(2, 3, 'ocupada', 4);
    this.ejemploMesa(2, 6, 'cobrar', 16);
    this.ejemploLlevar('Juan Pérez', 'cocina', 8);
    this.ejemploLlevar('María López', 'cobrar', 14);
    this.ejemploLlevar('Ana Torres', 'pagado', 22);
    this.aviso.set(null);
  }

  private ejemploMesa(piso: PisoId, numero: number, tipo: 'ocupada' | 'esperando' | 'cobrar', minutos = 0): void {
    const atencion = this.abrirMesa(piso, numero);
    if (tipo === 'esperando') {
      this.agregarPlato(atencion.id, { id: 'm-ceviche', nombre: 'Ceviche', precio: 22 }, ETIQUETA_CATEGORIA.marino);
      this.agregarPlato(atencion.id, { id: 'b-inca', nombre: 'Inca Kola personal', precio: 4 }, ETIQUETA_CATEGORIA.bebidas);
      this.enviarACocina(atencion.id);
      this.atrasar(atencion.id, minutos);
      return;
    }
    this.agregarCriollo(
      atencion.id,
      { id: 's-arroz-pollo', nombre: 'Arroz con pollo', precio: PRECIO_CRIOLLO },
      ENTRADAS_CRIOLLO[0],
    );
    this.agregarPlato(atencion.id, { id: 'b-inca', nombre: 'Inca Kola personal', precio: 4 }, ETIQUETA_CATEGORIA.bebidas);
    if (tipo === 'ocupada') {
      this.atrasar(atencion.id, minutos);
      return;
    }
    this.enviarACocina(atencion.id);
    for (const linea of this.lineasDe(atencion.id)) {
      this.simularPreparado(linea.id);
    }
    this.pedirCuenta(atencion.id);
    this.atrasar(atencion.id, minutos);
  }

  private ejemploLlevar(nombre: string, tipo: 'cocina' | 'cobrar' | 'pagado', minutos = 0): void {
    const atencion = this.nuevoLlevar(nombre);
    this.agregarPlato(atencion.id, { id: 'x-lomo', nombre: 'Lomo saltado', precio: 16 }, ETIQUETA_CATEGORIA.ejecutivo);
    this.agregarPlato(atencion.id, { id: 'b-chicha', nombre: 'Chicha morada', precio: 5 }, ETIQUETA_CATEGORIA.bebidas);
    this.enviarACocina(atencion.id);
    if (tipo === 'cocina') {
      this.atrasar(atencion.id, minutos);
      return;
    }
    for (const linea of this.lineasDe(atencion.id)) {
      this.simularPreparado(linea.id);
    }
    if (tipo === 'pagado') {
      this.patchAtencion(atencion.id, { pagado: true });
    }
    this.atrasar(atencion.id, minutos);
  }

  private atrasar(atencionId: string, minutos: number): void {
    if (minutos <= 0) {
      return;
    }
    this.patchAtencion(atencionId, { abiertaEn: Date.now() - minutos * 60_000 });
  }
}

function crearMesas(): MesaSalon[] {
  const lista: MesaSalon[] = [];
  for (const piso of [1, 2] as const) {
    const hasta = piso === 1 ? 10 : 15;
    for (let numero = 1; numero <= hasta; numero += 1) {
      lista.push({
        id: claveMesa(piso, numero),
        piso,
        numero,
        estado: 'LIBRE',
        atencionId: null,
      });
    }
  }
  return lista;
}

function leerPiso(): PisoId {
  try {
    return localStorage.getItem(PISO_GUARDADO) === '2' ? 2 : 1;
  } catch {
    return 1;
  }
}

function vibrar(): void {
  try {
    navigator.vibrate?.(12);
  } catch {
    /* el navegador de escritorio no vibra */
  }
}

export function etiquetaEstadoMesa(estado: EstadoMesaSalon): string {
  switch (estado) {
    case 'LIBRE':
      return 'Libre';
    case 'OCUPADA':
      return 'Ocupada';
    case 'CUENTA':
      return 'Cuenta';
  }
}
