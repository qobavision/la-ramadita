import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { MeseroSalon } from './mesero.salon';

describe('MeseroSalon', () => {
  let salon: MeseroSalon;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    salon = TestBed.inject(MeseroSalon);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('carga mesas reales y no inventa pisos', () => {
    salon.cargar().subscribe();
    responderCarga();
    expect(salon.mesas().map((m) => m.zona)).toEqual(['Salón Principal']);
    expect(salon.mesas()[0].id).toBe(5);
    expect(salon.mesas()[0].estado).toBe('LIBRE');
  });

  it('crea una atención de mesa libre y envía un segundo pedido a la misma atención', () => {
    salon.cargar().subscribe();
    responderCarga();

    salon.abrirMesa(5).subscribe((atencion) => {
      expect(atencion.id).toBe(15);
      expect(atencion.codigo).toBe('#015');
    });
    const crear = http.expectOne(`${environment.apiUrl}/atenciones`);
    expect(crear.request.body).toEqual({ tipo: 'MESA', mesaId: 5, cantidadComensales: 1 });
    crear.flush(atencionApi());
    http.expectOne(`${environment.apiUrl}/mesas`).flush([mesaApi('OCUPADA')]);

    salon.agregarPlato(15, { id: 11, nombre: 'Ceviche', precio: 99 }, 'Platos marinos');
    salon.guardarNota(salon.lineasDe(15)[0].id, 'Sin ají');
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(1));
    const envio = http.expectOne(`${environment.apiUrl}/atenciones/15/pedidos`);
    expect(envio.request.body.enviar).toBe(true);
    expect(envio.request.body.lineas[0].productoId).toBe(11);
    expect(envio.request.body.lineas[0].observacion).toBe('Sin ají');
    expect(envio.request.body.lineas[0].comensalNumero).toBe(1);
    envio.flush(pedidoApi(1, 11, 'Ceviche', 30));

    salon.agregarPlato(15, { id: 12, nombre: 'Lomo saltado', precio: 26 }, 'Menú ejecutivo');
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(1));
    const segundo = http.expectOne(`${environment.apiUrl}/atenciones/15/pedidos`);
    segundo.flush(pedidoApi(2, 12, 'Lomo saltado', 26));
    expect(salon.lineasDe(15).length).toBe(2);
    expect(new Set(salon.lineasDe(15).map((l) => l.pedidoId))).toEqual(new Set([1, 2]));
  });

  it('crea para llevar sin mesa falsa', () => {
    salon.cargar().subscribe();
    responderCarga();
    salon.nuevoLlevar().subscribe((atencion) => {
      expect(atencion.paraLlevar).toBe(true);
      expect(atencion.mesaId).toBeNull();
    });
    const crear = http.expectOne(`${environment.apiUrl}/atenciones`);
    expect(crear.request.body).toEqual({ tipo: 'PARA_LLEVAR', cantidadComensales: 1 });
    crear.flush({ ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null, nombreCliente: null });
  });

  function responderCarga(): void {
    http.expectOne(`${environment.apiUrl}/turnos/actual`).flush({
      id: 3,
      ambito: 'RESTAURANTE',
      unidad: 'Restaurante',
      estado: 'ABIERTO',
      horaInicio: '12:00',
      horaFin: '23:00',
      responsable: 'Ana',
    });
    http.expectOne(`${environment.apiUrl}/mesas`).flush([mesaApi('DISPONIBLE')]);
    http.expectOne(`${environment.apiUrl}/atenciones`).flush([]);
    http.expectOne((req) => req.url === `${environment.apiUrl}/cartas/vigente`).flush({
      id: 1,
      nombre: 'Almuerzo',
      ambito: 'RESTAURANTE',
      fecha: '2026-10-21',
      estado: 'ACTIVA',
      vigente: true,
      detalles: [],
    });
  }
});

function mesaApi(estado: string) {
  return {
    id: 5,
    zonaId: 2,
    zona: 'Salón Principal',
    numero: '5',
    nombre: 'Mesa 5',
    estado,
    activa: true,
  };
}

function atencionApi() {
  return {
    atencionId: 15,
    codigoVisual: '#015',
    tipo: 'MESA',
    mesa: { id: 5, numero: '5', zona: 'Salón Principal' },
    nombreCliente: null,
    cantidadComensales: 1,
    horaInicio: '2026-10-21T18:00:00',
    estado: 'ABIERTA',
    meseroResponsable: 'Luis Pérez',
    pedidos: [],
  };
}

function pedidoApi(id: number, productoId: number, nombre: string, precio: number) {
  return {
    id,
    atencionId: 15,
    estado: 'ENVIADO_COCINA',
    fechaCreacion: '2026-10-21T18:00:00',
    fechaEnvio: '2026-10-21T18:01:00',
    detalles: [
      {
        id,
        productoId,
        nombre,
        cantidad: 1,
        precioUnitario: precio,
        observacion: 'Sin ají',
        comensalNumero: 1,
        estadoItem: 'ACTIVO',
        estadoCocina: 'PENDIENTE',
        padreId: null,
      },
    ],
  };
}
