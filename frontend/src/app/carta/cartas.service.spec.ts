import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { CartasService } from './cartas.service';

describe('CartasService', () => {
  let service: CartasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CartasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lee la carta vigente por el ámbito del turno', () => {
    service.vigente('Restaurante').subscribe((carta) => {
      expect(carta.vigente).toBe(true);
      expect(carta.detalles[0].productoId).toBe(11);
      expect(carta.detalles[0].precioEfectivo).toBe(30);
      expect(carta.detalles[0].imagen).toBe(environment.apiUrl + '/productos/imagenes/foto.jpg');
    });
    const peticion = http.expectOne((req) => req.url === `${environment.apiUrl}/cartas/vigente`);
    expect(peticion.request.params.get('ambito')).toBe('RESTAURANTE');
    peticion.flush({
      id: 1,
      nombre: 'Almuerzo',
      ambito: 'RESTAURANTE',
      fecha: '2026-10-21',
      estado: 'ACTIVA',
      vigente: true,
      detalles: [
        {
          id: 4,
          productoId: 11,
          nombre: 'Ceviche',
          imagenUrl: '/productos/imagenes/foto.jpg',
          seccion: 'A_LA_CARTA',
          precioDia: 30,
          precioBase: 32,
          precioEfectivo: 30,
          estado: 'DISPONIBLE',
          componentes: [],
        },
      ],
    });
  });
});
