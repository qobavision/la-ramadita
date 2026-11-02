import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AtencionApi, AtencionesService } from './atenciones.service';

describe('AtencionesService', () => {
  let service: AtencionesService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/atenciones`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AtencionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lista las atenciones abiertas', () => {
    service.listar().subscribe((items) => {
      expect(items[0].codigoVisual).toBe('#015');
      expect(items[0].mesa?.id).toBe(5);
    });
    const peticion = http.expectOne(base);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([atencionApi()]);
  });

  it('crea una atención de mesa sin enviar el mesero', () => {
    service.crear({ tipo: 'MESA', mesaId: 5, cantidadComensales: 3 }).subscribe((item) => {
      expect(item.atencionId).toBe(15);
    });
    const peticion = http.expectOne(base);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ tipo: 'MESA', mesaId: 5, cantidadComensales: 3 });
    expect(peticion.request.body.meseroId).toBeUndefined();
    peticion.flush(atencionApi());
  });

  it('crea una atención para llevar sin mesa inventada', () => {
    service
      .crear({ tipo: 'PARA_LLEVAR', nombreCliente: 'Juan Pérez', cantidadComensales: 1 })
      .subscribe();
    const peticion = http.expectOne(base);
    expect(peticion.request.body.mesaId).toBeUndefined();
    expect(peticion.request.body.tipo).toBe('PARA_LLEVAR');
    peticion.flush({
      ...atencionApi(),
      tipo: 'PARA_LLEVAR',
      mesa: null,
      nombreCliente: 'Juan Pérez',
    });
  });

  it('envía un pedido nuevo a cocina con comensal y observación', () => {
    service
      .crearPedido(15, {
        enviar: true,
        lineas: [{ productoId: 11, cantidad: 1, observacion: 'Sin ají', comensalNumero: 2 }],
      })
      .subscribe((pedido) => {
        expect(pedido.estado).toBe('ENVIADO_COCINA');
      });
    const peticion = http.expectOne(`${base}/15/pedidos`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body.enviar).toBe(true);
    expect(peticion.request.body.lineas[0].comensalNumero).toBe(2);
    peticion.flush({
      id: 2,
      atencionId: 15,
      estado: 'ENVIADO_COCINA',
      fechaCreacion: '2026-10-21T18:00:00',
      fechaEnvio: '2026-10-21T18:00:00',
      detalles: [],
    });
  });

  it('actualiza un borrador incluso al quitar la última línea', () => {
    service.actualizarBorrador(8, { enviar: false, lineas: [] }).subscribe();
    const peticion = http.expectOne(`${environment.apiUrl}/pedidos/8`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ enviar: false, lineas: [] });
    peticion.flush({ id: 8, estado: 'BORRADOR', detalles: [] });
  });

  it('comprueba la salida de una atención sin enviar borrados de productos', () => {
    service.salirDeMesa(15).subscribe();
    const peticion = http.expectOne(`${base}/15/salida`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({});
    peticion.flush({ ...atencionApi(), estado: 'CERRADA' });
  });

  it('envía el borrador por su ID', () => {
    service.enviar(8).subscribe();
    const peticion = http.expectOne(`${environment.apiUrl}/pedidos/8/envio`);
    expect(peticion.request.method).toBe('POST');
    peticion.flush({ id: 8, estado: 'ENVIADO_COCINA', detalles: [] });
  });

  it('cancela la línea enviada con motivo sin usar DELETE', () => {
    service.cancelarLinea(8, 20).subscribe();
    const peticion = http.expectOne(`${environment.apiUrl}/pedidos/8/detalles/20/cancelacion`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body.motivo).toContain('cliente');
    peticion.flush({ id: 8, estado: 'ENVIADO_COCINA', detalles: [] });
  });
});

function atencionApi(): AtencionApi {
  return {
    atencionId: 15,
    codigoVisual: '#015',
    tipo: 'MESA',
    mesa: { id: 5, numero: '5', zona: 'Segundo Piso' },
    nombreCliente: null,
    cantidadComensales: 3,
    horaInicio: '2026-10-21T18:00:00',
    estado: 'ABIERTA',
    meseroResponsable: 'Luis Pérez',
    pedidos: [],
  };
}
