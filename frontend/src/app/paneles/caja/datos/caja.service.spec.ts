import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { Usuario } from '../../../auth/auth.models';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { BoletaCaja, EstadoCaja, centimos } from './caja.models';
import { CajaService, SolicitudCobro, nuevaClaveOperacion } from './caja.service';
import { nombreClienteDemo } from './cliente-demo';

const estado = (): EstadoCaja => ({
  turnoAbierto: true,
  caja: { id: 8, unidad: 'Restaurante', abierta: true, apertura: 1000, fondo: 20000 },
  cuentas: [
    {
      id: 21,
      codigo: '#021',
      mesa: '05',
      zona: 'Sala principal',
      cliente: '',
      mesero: 'Justin G.',
      creadaEn: 2000,
      cobrable: true,
      productos: [{ id: '100', nombre: 'Lomo saltado', cantidad: 2, precio: 2600 }],
    },
  ],
  cobros: [],
  boletas: [],
  movimientos: [],
  cierres: [],
});
const pago = (): SolicitudCobro => ({
  cuentaId: 21,
  importe: 2600,
  partes: [{ metodo: 'Efectivo', importe: 2600, referencia: '' }],
  recibido: 3000,
  productos: [{ productoId: '100', cantidad: 1 }],
  cliente: 'Cliente',
  documento: '00000001',
});
const boleta = (): BoletaCaja => ({
  id: 60,
  unidad: 'Restaurante',
  numero: 'B001-000060',
  fecha: 3000,
  cuenta: {
    ...estado().cuentas[0],
    productos: [{ id: '100', nombre: 'Lomo saltado', cantidad: 1, precio: 2600 }],
  },
  cliente: 'Cliente',
  documento: '00000001',
  cajero: 'Ana Torres',
  pagos: [
    {
      id: 40,
      cuentaId: 21,
      cajaId: 8,
      fecha: 3000,
      partes: pago().partes,
      aplicaciones: [{ productoId: '100', importe: 2600 }],
      recibido: 3000,
      vuelto: 400,
    },
  ],
  total: 2600,
  baseImponible: 2203,
  impuesto: 397,
  tasaImpuesto: 1800,
});

describe('Caja conectada a API', () => {
  let api: CajaService, http: HttpTestingController;
  let usuario: ReturnType<typeof signal<Usuario | null>>;
  let cambios: Subject<void>;
  beforeEach(() => {
    usuario = signal<Usuario | null>(null);
    cambios = new Subject<void>();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { usuario } },
        {
          provide: PedidosTiempoReal,
          useValue: { cambios, activar: () => {} },
        },
      ],
    });
    api = TestBed.inject(CajaService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });
  afterEach(() => http.verify());
  function cargar(e = estado()) {
    api.recargar().subscribe();
    http.expectOne('/api/v1/caja').flush(e);
  }

  it('no inventa cuentas y lee el estado del servidor', () => {
    expect(api.cuentas()).toHaveLength(0);
    cargar();
    expect(api.caja().id).toBe(8);
    expect(api.pendientes()).toHaveLength(1);
    expect(api.porCobrar()).toBe(5200);
    expect(api.efectivoEsperado()).toBe(20000);
  });
  it('actualiza las cuentas por el aviso WebSocket sin recargar la página', () => {
    usuario.set({
      id: 8,
      username: 'caja.prueba',
      nombre: 'Ana',
      apellido: 'Torres',
      rol: 'CAJA',
      rolNombre: 'CAJA',
      funcionActual: 'CAJA',
      activo: true,
      fechaCreacion: '',
    });
    TestBed.tick();
    const inicial = estado();
    inicial.cuentas = [];
    http.expectOne('/api/v1/caja').flush(inicial);
    expect(api.pendientes()).toHaveLength(0);
    cambios.next();
    http.expectOne('/api/v1/caja').flush(estado());
    expect(api.pendientes()).toHaveLength(1);
  });
  it('conserva el estado y el aviso cuando el layout vuelve a consultar la misma identidad', () => {
    usuario.set({
      id: 8,
      username: 'caja.prueba',
      nombre: 'Ana',
      apellido: 'Torres',
      rol: 'CAJA',
      rolNombre: 'CAJA',
      funcionActual: 'CAJA',
      activo: true,
      fechaCreacion: '',
    });
    TestBed.tick();
    http.expectOne('/api/v1/caja').flush(estado());
    api.aviso.set('Cierre registrado');
    usuario.update((u) => (u ? { ...u } : null));
    TestBed.tick();
    http.expectNone('/api/v1/caja');
    expect(api.caja().id).toBe(8);
    expect(api.aviso()).toBe('Cierre registrado');
  });
  it('descuenta pagos por productos y excluye cuentas que volvieron a cocina', () => {
    const e = estado();
    e.cobros = boleta().pagos;
    cargar(e);
    expect(api.saldo(21)).toBe(2600);
    expect(api.cantidadPendiente(21, '100')).toBe(1);
    expect(api.recaudado()).toBe(2600);
    expect(api.efectivoEsperado()).toBe(22600);
    e.cuentas[0].cobrable = false;
    cargar(e);
    expect(api.pendientes()).toHaveLength(0);
  });
  it('solicita una precuenta actual sin enviar pagos ni modificar saldos', () => {
    cargar();
    api.precuenta(21).subscribe();
    const p = http.expectOne('/api/v1/caja/cuentas/21/precuenta');
    expect(p.request.method).toBe('GET');
    p.flush({
      cuenta: estado().cuentas[0],
      unidad: 'Restaurante',
      fecha: 3000,
      total: 5200,
      pagado: 0,
      saldo: 5200,
    });
    expect(api.saldo(21)).toBe(5200);
    expect(api.cobros()).toHaveLength(0);
  });
  it('envía la selección y medios, y recarga el estado autorizado después del cobro', () => {
    cargar();
    let recibida: BoletaCaja | undefined;
    api.cobrar(pago()).subscribe((b) => (recibida = b));
    const p = http.expectOne('/api/v1/caja/cuentas/21/cobros');
    expect(p.request.body.claveOperacion).toMatch(/^[0-9a-f-]{36}$/);
    expect(p.request.body.productos).toEqual([{ productoId: '100', cantidad: 1 }]);
    expect(p.request.body.cajero).toBeUndefined();
    expect(api.procesando()).toBe(true);
    p.flush(boleta());
    const e = estado();
    e.cobros = boleta().pagos;
    e.boletas = [boleta()];
    http.expectOne('/api/v1/caja').flush(e);
    expect(recibida?.numero).toBe('B001-000060');
    expect(api.saldo(21)).toBe(2600);
    expect(api.procesando()).toBe(false);
  });
  it('conserva la clave al reintentar tras una respuesta de red perdida', () => {
    cargar();
    api.cobrar(pago()).subscribe({ error: () => {} });
    const primera = http.expectOne('/api/v1/caja/cuentas/21/cobros');
    const clave = primera.request.body.claveOperacion;
    primera.error(new ProgressEvent('error'));
    api.cobrar(pago()).subscribe();
    const segunda = http.expectOne('/api/v1/caja/cuentas/21/cobros');
    expect(segunda.request.body.claveOperacion).toBe(clave);
    segunda.flush(boleta());
    http.expectOne('/api/v1/caja').flush(estado());
  });
  it('bloquea otra operación mientras el cobro está en curso', () => {
    cargar();
    api.cobrar(pago()).subscribe();
    let error: unknown;
    api.cobrar(pago()).subscribe({ error: (e) => (error = e) });
    expect(error).toBeInstanceOf(Error);
    http.expectOne('/api/v1/caja/cuentas/21/cobros').flush(boleta());
    http.expectOne('/api/v1/caja').flush(estado());
  });
  it('pone el resumen cerrado en cero conservando los comprobantes del servidor', () => {
    const e = estado();
    e.cobros = boleta().pagos;
    e.boletas = [boleta()];
    e.caja = { ...e.caja, abierta: false, cierre: 4000, contado: 22600, esperado: 22600 };
    e.cierres = [e.caja];
    cargar(e);
    expect(api.fondoActual()).toBe(0);
    expect(api.efectivoEsperado()).toBe(0);
    expect(api.recaudado()).toBe(0);
    expect(api.boletas()).toHaveLength(1);
    expect(api.cierres()[0].contado).toBe(22600);
  });
  it('no sustituye una respuesta nueva por otra lectura anterior más lenta', () => {
    api.recargar().subscribe();
    api.recargar().subscribe();
    const peticiones = http.match('/api/v1/caja');
    const actual = estado();
    actual.caja.fondo = 30000;
    peticiones[1].flush(actual);
    peticiones[0].flush(estado());
    expect(api.fondoActual()).toBe(30000);
  });
  it('muestra el fallo de conexión sin rellenar con datos ficticios', () => {
    api.recargar().subscribe({ error: () => {} });
    http.expectOne('/api/v1/caja').error(new ProgressEvent('error'));
    expect(api.errorConexion()).toContain('servidor');
    expect(api.cuentas()).toHaveLength(0);
    expect(api.cargando()).toBe(false);
  });
  it('mantiene céntimos exactos y el autocompletado de DNI explícitamente simulado', () => {
    expect(centimos('12,50')).toBe(1250);
    expect(centimos('1.999')).toBeNull();
    expect(nombreClienteDemo('123')).toBeNull();
    expect(nombreClienteDemo('00000001')).toBe(nombreClienteDemo('00000001'));
  });
  it('genera claves de cobro sin depender de randomUUID disponible solo en contexto seguro', () => {
    const stub = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      throw new Error('No disponible en HTTP LAN');
    });
    try {
      const clave = nuevaClaveOperacion();
      expect(clave).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(nuevaClaveOperacion()).not.toBe(clave);
    } finally {
      stub.mockRestore();
    }
  });
});
