import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../auth/auth.service';
import { PedidosTiempoReal } from './pedidos-tiempo-real';

class SocketPrueba {
  static abiertos: SocketPrueba[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onerror?: () => void;
  onmessage?: (e: { data: string }) => void;
  close = vi.fn(() => this.onclose?.());
  constructor(readonly url: URL) {
    SocketPrueba.abiertos.push(this);
  }
}

describe('PedidosTiempoReal', () => {
  const cuenta = { id: 7, rol: 'COCINA', funcionActual: 'COCINA' };
  let usuario = signal<typeof cuenta | null>(cuenta);
  let http: HttpTestingController;
  let servicio: PedidosTiempoReal;
  const ruta = '/api/v1/pedidos/eventos/conexion';

  beforeEach(() => {
    vi.useFakeTimers();
    SocketPrueba.abiertos = [];
    usuario = signal<typeof cuenta | null>(cuenta);
    vi.stubGlobal('WebSocket', SocketPrueba);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { usuario } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    servicio = TestBed.inject(PedidosTiempoReal);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    http.verify();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function conectar() {
    servicio.activar();
    TestBed.tick();
    http.expectOne(ruta).flush({ ticket: 'pase-unico' });
    const socket = SocketPrueba.abiertos.at(-1)!;
    socket.onopen?.();
    return socket;
  }

  it('solicita pase por HTTP y usa el mismo servidor sin poner JWT en la URL', () => {
    const socket = conectar();
    expect(socket.url.pathname).toBe('/ws/pedidos');
    expect(socket.url.searchParams.get('ticket')).toBe('pase-unico');
    expect(socket.url.searchParams.has('token')).toBe(false);
    expect(servicio.conectado()).toBe(true);
    const recibir = vi.fn();
    servicio.cambios.subscribe(recibir);
    socket.onmessage?.({ data: '{"tipo":"PEDIDOS_ACTUALIZADOS"}' });
    expect(recibir).toHaveBeenCalledOnce();
  });

  it('avisa el preparar cierre sin perder la recarga de pedidos', () => {
    const socket = conectar();
    const pedidos = vi.fn();
    const cierre = vi.fn();
    servicio.cambios.subscribe(pedidos);
    servicio.cierrePreparado.subscribe(cierre);
    socket.onmessage?.({ data: '{"tipo":"TURNO_EN_CIERRE"}' });
    expect(cierre).toHaveBeenCalledOnce();
    expect(pedidos).toHaveBeenCalledOnce();
  });

  it('notifica cambios de fotos sin provocar una recarga de pedidos', () => {
    const socket = conectar(), catalogo = vi.fn(), pedidos = vi.fn();
    servicio.catalogoActualizado.subscribe(catalogo); servicio.cambios.subscribe(pedidos);
    socket.onmessage?.({ data: '{"tipo":"CATALOGO_ACTUALIZADO"}' });
    expect(catalogo).toHaveBeenCalledOnce(); expect(pedidos).not.toHaveBeenCalled();
  });

  it('reconecta con pase nuevo y no reconecta por cada actualización de auth/me', () => {
    const socket = conectar();
    usuario.set({ ...cuenta });
    TestBed.tick();
    http.expectNone(ruta);
    socket.onclose?.();
    expect(servicio.conectado()).toBe(false);
    vi.advanceTimersByTime(1000);
    http.expectOne(ruta).flush({ ticket: 'segundo-pase' });
    expect(SocketPrueba.abiertos.at(-1)!.url.searchParams.get('ticket')).toBe('segundo-pase');
  });

  it('logout cierra la conexión y cancela futuros reintentos', () => {
    const socket = conectar();
    usuario.set(null);
    TestBed.tick();
    expect(socket.close).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(30_000);
    http.expectNone(ruta);
    expect(servicio.conectado()).toBe(false);
  });

  it('fallo de conexión reintenta sin recargar la página y permite cerrar sesión', () => {
    servicio.activar();
    TestBed.tick();
    http.expectOne(ruta).flush({}, { status: 503, statusText: 'Sin conexión' });
    vi.advanceTimersByTime(1000);
    const nuevo = http.expectOne(ruta);
    usuario.set(null);
    TestBed.tick();
    expect(nuevo.cancelled).toBe(true);
  });
});
