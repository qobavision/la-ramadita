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
    service.crear({ tipo: 'PARA_LLEVAR', nombreCliente: 'Juan Pérez', cantidadComensales: 1 }).subscribe();
    const peticion = http.expectOne(base);
    expect(peticion.request.body.mesaId).toBeUndefined();
    expect(peticion.request.body.tipo).toBe('PARA_LLEVAR');
    peticion.flush({ ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null, nombreCliente: 'Juan Pérez' });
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
