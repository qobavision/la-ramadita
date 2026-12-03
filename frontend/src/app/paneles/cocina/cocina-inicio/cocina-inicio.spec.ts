import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../../auth/auth.service';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { pedidosDemostracion } from '../datos/cocina.demo';
import { PedidoCocina } from '../datos/cocina.models';
import { CocinaInicio } from './cocina-inicio';
import { SonidoCocina } from '../datos/sonido-cocina';

describe('Cocina conectada', () => {
  let http: HttpTestingController;
  let cambios: Subject<void>;
  const base = '/api/v1/cocina/atenciones';
  const fullscreenOriginal = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
  const salidaOriginal = Object.getOwnPropertyDescriptor(document, 'exitFullscreen');
  const sonido = {
    disponible: true,
    activo: signal(true),
    activando: signal(false),
    avisar: vi.fn(),
    alternar: vi.fn(),
  };

  function iniciar(pedidos = pedidosDemostracion(), zonaInicial?: string) {
    const zona =
      zonaInicial ??
      (pedidos.length === 1 && pedidos[0].zonaId != null ? String(pedidos[0].zonaId) : '1');
    localStorage.setItem('lr.cocina.zona', zona);
    cambios = new Subject<void>();
    sonido.avisar.mockClear();
    TestBed.configureTestingModule({
      imports: [CocinaInicio],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: PedidosTiempoReal,
          useValue: { cambios, activar: vi.fn(), conectado: signal(true) },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: signal({
              nombre: 'Ana',
              apellido: 'Torres',
              username: 'ana.cocina',
              empleado: { correoPersonal: 'ana@example.com' },
            }),
          },
        },
      ],
    });
    TestBed.overrideComponent(CocinaInicio, {
      set: { providers: [{ provide: SonidoCocina, useValue: sonido }] },
    });
    const fixture = TestBed.createComponent(CocinaInicio);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos,
    });
    fixture.detectChanges();
    return { fixture, elemento: fixture.nativeElement as HTMLElement };
  }

  function recibir(pedidos: readonly PedidoCocina[]) {
    cambios.next();
    http.expectOne(base).flush({
      zonas: [{ id: 1, nombre: 'Salón principal' }, { id: 2, nombre: 'Terraza' }],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos,
    });
  }

  afterEach(() => {
    localStorage.removeItem('lr.cocina.zona');
    http?.verify();
    TestBed.resetTestingModule();
    if (fullscreenOriginal)
      Object.defineProperty(document, 'fullscreenElement', fullscreenOriginal);
    else Reflect.deleteProperty(document, 'fullscreenElement');
    if (salidaOriginal) Object.defineProperty(document, 'exitFullscreen', salidaOriginal);
    else Reflect.deleteProperty(document, 'exitFullscreen');
  });

  it('muestra zonas reales en botones y las modalidades en el desplegable', () => {
    const { elemento } = iniciar();
    const monitor = elemento.querySelector('.kc-monitor')!;
    expect(monitor.querySelectorAll('app-cocina-ticket')).toHaveLength(4);
    expect(monitor.querySelector('.ms-quien')).toBeNull();
    expect(elemento.querySelector('.ms-avatar')?.textContent).toContain('AT');
    expect(elemento.querySelector('.ms-salon__local')?.textContent).toContain(
      'La Ramadita · Restaurante',
    );
    expect(
      [...elemento.querySelectorAll('.kc-filtros button')].map((b) => b.textContent?.trim()),
    ).toEqual(['Salón principal', 'Terraza']);
    expect(
      [...elemento.querySelectorAll('.kc-zona option')].map((o) => o.textContent?.trim()),
    ).toEqual(['Todos', 'Pendientes', 'Para llevar', 'Listos']);
    expect(
      [...elemento.querySelectorAll('.kc-resumen strong')].map((n) => Number(n.textContent)),
    ).toEqual([2, 1, 1, 4]);
  });

  it('no presenta pedidos de ejemplo cuando la API está vacía', () => {
    const { elemento } = iniciar([]);
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(0);
    expect(elemento.querySelector('.kc-vacio')).not.toBeNull();
  });

  it('inicia el pedido completo, bloquea doble toque y habilita los checks después de confirmar', () => {
    const datos = pedidosDemostracion().slice(0, 1);
    const { fixture, elemento } = iniciar(datos);
    const plato = elemento.querySelector<HTMLButtonElement>('.kc-plato')!;
    const boton = elemento.querySelector<HTMLButtonElement>('.kc-ticket__completar')!;
    expect(plato.disabled).toBe(true);
    expect(plato.querySelector('.kc-plato__marca')).toBeNull();
    expect(boton.textContent).toContain('Iniciar preparación');
    boton.click();
    boton.click();
    const inicio = http.expectOne(base + '/' + datos[0].id + '/preparacion');
    expect(inicio.request.method).toBe('POST');
    expect(inicio.request.body).toEqual({ zonaId: 1 });
    inicio.flush(null);
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: [
        {
          ...datos[0],
          estado: 'EN_PREPARACION',
          platos: datos[0].platos.map((p) => ({ ...p, estadoCocina: 'EN_PREPARACION' })),
        },
      ],
    });
    fixture.detectChanges();
    expect(plato.disabled).toBe(false);
    expect(plato.querySelector('.kc-plato__marca')).not.toBeNull();
    expect(elemento.querySelector('.kc-estado')?.textContent).toContain('En proceso');
    expect(boton.textContent).toContain('Pedido terminado');
  });

  it('envía el check individual y actualiza Listo solo desde la respuesta del servidor', () => {
    const pedido: PedidoCocina = { ...pedidosDemostracion()[0], estado: 'EN_PREPARACION' };
    const { fixture, elemento } = iniciar([pedido]);
    elemento.querySelector<HTMLButtonElement>('.kc-plato')!.click();
    http
      .expectOne(base + '/' + pedido.id + '/detalles/' + pedido.platos[0].id + '/preparado')
      .flush(null);
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: [
        {
          ...pedido,
          estado: 'PREPARADO',
          preparadoEn: Date.now(),
          platos: pedido.platos.map((p) => ({ ...p, estadoCocina: 'PREPARADO' })),
        },
      ],
    });
    fixture.detectChanges();
    expect(elemento.querySelector('.kc-ticket--listo')).not.toBeNull();
    expect(elemento.querySelector('.kc-plato__marca')).not.toBeNull();
    expect(elemento.querySelector('.kc-resumen .ms-kpi__card--verde strong')?.textContent).toBe(
      '1',
    );
  });

  it('Pedido listo usa una sola acción y no habilita los platos cancelados', () => {
    const pedido: PedidoCocina = { ...pedidosDemostracion()[1], estado: 'EN_PREPARACION' };
    const { fixture, elemento } = iniciar([pedido]);
    expect(elemento.querySelector<HTMLButtonElement>('.kc-plato--cancelado')!.disabled).toBe(true);
    elemento.querySelector<HTMLButtonElement>('.kc-ticket__completar')!.click();
    http.expectOne(base + '/' + pedido.id + '/listo').flush(null);
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: [],
    });
    fixture.detectChanges();
    expect(elemento.querySelector('app-cocina-ticket')).toBeNull();
  });

  it('ante conflicto informa el error y recupera el estado sin marcar el pedido localmente', () => {
    const datos = pedidosDemostracion().slice(0, 1);
    const { fixture, elemento } = iniciar(datos);
    elemento.querySelector<HTMLButtonElement>('.kc-ticket__completar')!.click();
    http
      .expectOne(base + '/' + datos[0].id + '/preparacion')
      .flush({ detail: 'El pedido fue anulado' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: [],
    });
    fixture.detectChanges();
    expect(elemento.querySelector('[role="status"]')?.textContent).toContain('anulado');
    expect(elemento.querySelector('app-cocina-ticket')).toBeNull();
  });

  it('recibe envíos nuevos mediante WebSocket sin recargar la página', () => {
    const { fixture, elemento } = iniciar([]);
    cambios.next();
    http.expectOne(base).flush({
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
      ],
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: pedidosDemostracion(),
    });
    fixture.detectChanges();
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(4);
    expect(sonido.avisar).toHaveBeenCalledTimes(1);
  });

  it('no suena en la carga inicial, al reconectar ni al actualizar estados existentes', () => {
    const pedido = pedidosDemostracion()[0];
    iniciar([pedido]);
    expect(sonido.avisar).not.toHaveBeenCalled();
    recibir([pedido]);
    recibir([{ ...pedido, estado: 'EN_PREPARACION' }]);
    recibir([{
      ...pedido,
      estado: 'PREPARADO',
      platos: pedido.platos.map((p) => ({ ...p, estadoCocina: 'PREPARADO' })),
    }]);
    expect(sonido.avisar).not.toHaveBeenCalled();
  });

  it.each(['EN_PREPARACION', 'PREPARADO'] as const)(
    'avisa una vez por un adicional en la misma tarjeta tras %s',
    (estado) => {
      const pedido: PedidoCocina = {
        ...pedidosDemostracion()[0], estado,
        platos: pedidosDemostracion()[0].platos.map((p) => ({ ...p, estadoCocina: 'PREPARADO' })),
      };
      iniciar([pedido]);
      const conAdicional: PedidoCocina = {
        ...pedido,
        estado: estado === 'PREPARADO' ? 'ENVIADO_COCINA' : estado,
        platos: [...pedido.platos, {
          ...pedido.platos[0], id: 900, pedidoId: 500, adicional: true,
          estadoCocina: estado === 'PREPARADO' ? 'PENDIENTE' : 'EN_PREPARACION',
        }],
      };
      recibir([conAdicional]);
      recibir([conAdicional]);
      expect(sonido.avisar).toHaveBeenCalledTimes(1);
    },
  );

  it('ignora platos cancelados nuevos y los checks de platos conocidos', () => {
    const pedido = pedidosDemostracion()[0];
    iniciar([pedido]);
    recibir([{
      ...pedido,
      platos: [
        ...pedido.platos.map((p) => ({ ...p, estadoCocina: 'PREPARADO' as const })),
        { ...pedido.platos[0], id: 900, estadoItem: 'CANCELADO' },
      ],
    }]);
    expect(sonido.avisar).not.toHaveBeenCalled();
  });

  it('solo avisa en la zona actual y cambiar de zona no repite pedidos anteriores', () => {
    const { fixture, elemento } = iniciar([], '1');
    const terraza = pedidosDemostracion().find((p) => p.mesa !== null && p.zonaId === 2)!;
    recibir([terraza]);
    expect(sonido.avisar).not.toHaveBeenCalled();
    fixture.detectChanges();
    elemento.querySelectorAll<HTMLButtonElement>('.kc-filtros button')[1].click();
    recibir([terraza]);
    expect(sonido.avisar).not.toHaveBeenCalled();
    recibir([terraza, { ...terraza, id: 900 }]);
    expect(sonido.avisar).toHaveBeenCalledTimes(1);
  });

  it('avisa por un para llevar libre aunque el filtro visual esté en Listos', () => {
    const { fixture, elemento } = iniciar([], '2');
    const filtro = elemento.querySelector<HTMLSelectElement>('[aria-label="Filtrar pedidos"]')!;
    filtro.value = 'listos';
    filtro.dispatchEvent(new Event('change'));
    const llevar = pedidosDemostracion().find((p) => p.mesa === null)!;
    recibir([llevar]);
    fixture.detectChanges();
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(0);
    expect(sonido.avisar).toHaveBeenCalledTimes(1);
  });

  it('conserva los filtros para llevar y listos', () => {
    const { fixture, elemento } = iniciar();
    const filtro = elemento.querySelector<HTMLSelectElement>('[aria-label="Filtrar pedidos"]')!;
    filtro.value = 'llevar';
    filtro.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(1);
    filtro.value = 'listos';
    filtro.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(1);
  });

  it('con todos los checks marcados mantiene En proceso y exige Pedido listo', () => {
    const pedido: PedidoCocina = {
      ...pedidosDemostracion()[0],
      estado: 'EN_PREPARACION',
      platos: pedidosDemostracion()[0].platos.map((p) => ({ ...p, estadoCocina: 'PREPARADO' })),
    };
    const { elemento } = iniciar([pedido]);
    expect(elemento.querySelector('.kc-ticket--listo')).toBeNull();
    expect(elemento.querySelector('.kc-estado')?.textContent).toContain('En proceso');
    const confirmar = elemento.querySelector<HTMLButtonElement>('.kc-ticket__completar')!;
    expect(confirmar.textContent).toContain('Pedido terminado');
    confirmar.click();
    http.expectOne(base + '/' + pedido.id + '/listo').flush(null);
    http
      .expectOne(base)
      .flush({ zonas: [], unidad: 'RESTAURANTE', turnoAbierto: true, pedidos: [] });
  });

  it('muestra el para llevar libre en todas las zonas y lo oculta en las demás al afiliarse', () => {
    const llevar = {
      ...pedidosDemostracion().find((p) => p.mesa === null)!,
      zonaId: 2,
    };
    const { fixture, elemento } = iniciar([llevar], '1');
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(0);
    elemento.querySelectorAll<HTMLButtonElement>('.kc-filtros button')[1].click();
    fixture.detectChanges();
    expect(elemento.querySelector('app-cocina-ticket h3')?.textContent).toContain('Para llevar');
  });

  it('cambiar de zona actualiza tarjetas y resumen y conserva la selección', () => {
    const { fixture, elemento } = iniciar();
    elemento.querySelectorAll<HTMLButtonElement>('.kc-filtros button')[1].click();
    fixture.detectChanges();
    const cantidad =
      pedidosDemostracion().filter((p) => p.mesa !== null && p.zonaId === 2).length +
      pedidosDemostracion().filter((p) => p.mesa === null).length;
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(cantidad);
    expect(elemento.querySelector('.kc-resumen .ms-kpi__card--morado strong')?.textContent).toBe(
      String(cantidad),
    );
    expect(localStorage.getItem('lr.cocina.zona')).toBe('2');
  });

  it('muestra el responsable y bloquea acciones si otro cocinero tomó la mesa', () => {
    const pedido: PedidoCocina = {
      ...pedidosDemostracion()[0],
      estado: 'EN_PREPARACION',
      cocineroId: 8,
      cocinero: 'Justin G.',
      puedeOperar: false,
    };
    const { elemento } = iniciar([pedido]);
    expect(elemento.querySelector('.kc-ticket__referencia')?.textContent).toContain('Justin G.');
    expect(elemento.querySelector('.kc-ticket__completar')).toBeNull();
    expect(elemento.querySelector<HTMLButtonElement>('.kc-plato')!.disabled).toBe(true);
    http.expectNone(base + '/' + pedido.id + '/preparacion');
  });

  it('recupera una selección antigua de Todas usando la primera zona real', () => {
    const { elemento } = iniciar(undefined, 'todas');
    expect(elemento.querySelectorAll('app-cocina-ticket')).toHaveLength(4);
    expect(elemento.querySelector('.kc-filtros [aria-pressed="true"]')?.textContent).toContain(
      'Salón principal',
    );
    expect(localStorage.getItem('lr.cocina.zona')).toBe('1');
  });

  it('incorpora nuevas zonas configuradas sin crear opciones artificiales', () => {
    const { fixture, elemento } = iniciar();
    cambios.next();
    http.expectOne(base).flush({
      unidad: 'RESTAURANTE',
      turnoAbierto: true,
      pedidos: [],
      zonas: [
        { id: 1, nombre: 'Salón principal' },
        { id: 2, nombre: 'Terraza' },
        { id: 3, nombre: 'Balcón' },
      ],
    });
    fixture.detectChanges();
    expect(
      [...elemento.querySelectorAll('.kc-filtros button')].map((b) => b.textContent?.trim()),
    ).toEqual(['Salón principal', 'Terraza', 'Balcón']);
  });

  it('agrupa platos iguales y separa el que tiene nota distinta', () => {
    const base = pedidosDemostracion()[0];
    const pedido: PedidoCocina = {
      ...base,
      platos: [
        { ...base.platos[0], id: 1, nombre: 'Arroz con mariscos', cantidad: 1, observacion: null },
        { ...base.platos[0], id: 2, nombre: 'Arroz con mariscos', cantidad: 1, observacion: null },
        {
          ...base.platos[0],
          id: 3,
          nombre: 'Arroz con mariscos',
          cantidad: 1,
          observacion: 'Sin ají',
        },
      ],
    };
    const { elemento } = iniciar([pedido]);
    const filas = [...elemento.querySelectorAll('.kc-plato')];
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('2×');
    expect(filas[0].textContent).toContain('Arroz con mariscos');
    expect(filas[1].textContent).toContain('1×');
    expect(filas[1].textContent).toContain('Nota: Sin ají');
  });

  it('conserva los checks, pone cancelados al final y muestra Nota sin icono ni Adicional', () => {
    const ejemplo = pedidosDemostracion()[1];
    const pedido: PedidoCocina = {
      ...ejemplo,
      estado: 'EN_PREPARACION',
      platos: ejemplo.platos.map((p, i) => ({
        ...p,
        adicional: true,
        estadoCocina: i === 1 ? 'PREPARADO' : 'EN_PREPARACION',
      })),
    };
    const { elemento } = iniciar([pedido]);
    const filas = [...elemento.querySelectorAll('.kc-plato')];
    expect(filas.at(-1)?.classList.contains('kc-plato--cancelado')).toBe(true);
    expect(filas[0].classList.contains('kc-plato--listo')).toBe(false);
    expect(filas[1].classList.contains('kc-plato--listo')).toBe(true);
    const nota = elemento.querySelector('.kc-plato__nota')!;
    expect(nota.textContent).toContain('Nota: Con bistec bien cocido');
    expect(nota.querySelector('app-icono')).toBeNull();
    expect(elemento.querySelector('.kc-ticket__adicional')).toBeNull();
    expect(elemento.querySelector('.kc-estado')?.textContent).toContain('En proceso');
  });

  it('amplía solo el monitor y sincroniza la salida por Esc', async () => {
    const { fixture, elemento } = iniciar();
    const monitor = elemento.querySelector<HTMLElement>('.kc-monitor')!;
    const boton = elemento.querySelector<HTMLButtonElement>('.kc-pantalla')!;
    Object.defineProperty(monitor, 'requestFullscreen', {
      configurable: true,
      value: vi.fn(async () => {
        Object.defineProperty(document, 'fullscreenElement', {
          configurable: true,
          value: monitor,
        });
        document.dispatchEvent(new Event('fullscreenchange'));
      }),
    });
    boton.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-label')).toBe('Salir de pantalla completa');
    expect(monitor.contains(elemento.querySelector('.kc-encabezado'))).toBe(false);
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
    document.dispatchEvent(new Event('fullscreenchange'));
    fixture.detectChanges();
    expect(boton.getAttribute('aria-label')).toBe('Pantalla completa');
  });
});
