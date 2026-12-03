import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { AtencionApi, PedidoApi } from '../../../pedidos/atenciones.service';
import { MeseroSalon } from './mesero.salon';
import { Subject } from 'rxjs';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { MeseroAlertas } from './mesero.alertas';

describe('MeseroSalon', () => {
  let salon: MeseroSalon;
  let http: HttpTestingController;
  let cambios: Subject<void>;
  let catalogoActualizado: Subject<void>;
  const base = environment.apiUrl;
  const lomo = { id: 11, nombre: 'Lomo saltado', precio: 26 };

  beforeEach(() => {
    cambios = new Subject<void>();
    catalogoActualizado = new Subject<void>();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: PedidosTiempoReal, useValue: { cambios, catalogoActualizado, activar: vi.fn() } }],
    });
    salon = TestBed.inject(MeseroSalon);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('carga mesas reales y no inventa pisos', () => {
    cargar([]);
    expect(salon.mesas().map((m) => m.zona)).toEqual(['Salón Principal']);
    expect(salon.mesas()[0].id).toBe(5);
    expect(salon.mesas()[0].estado).toBe('LIBRE');
  });

  it('recarga las fotos de la carta sin bloquear ni volver a consultar los pedidos', () => {
    cargar([]);
    catalogoActualizado.next();
    const req = http.expectOne(r => r.url === base + '/cartas/vigente');
    http.expectNone(base + '/atenciones');
    req.flush({ id: 1, nombre: 'Carta actualizada', ambito: 'RESTAURANTE', fecha: '2026-11-02',
      estado: 'ACTIVA', vigente: true, detalles: [{ id: 1, productoId: 11, nombre: 'Lomo',
        seccion: 'MENU_EJECUTIVO', precioEfectivo: 26, estado: 'DISPONIBLE', componentes: [],
        imagenUrl: '/productos/imagenes/foto.jpg' }] });
    expect(salon.carta()?.detalles[0].imagen).toBe(base + '/productos/imagenes/foto.jpg');
  });

  it('usa el primer envío UTC como origen de cocina y no reinicia con los adicionales', () => {
    const primero = pedidoApi(1, 'ENVIADO_COCINA');
    const adicional = { ...pedidoApi(2, 'ENVIADO_COCINA'), fechaEnvio: '2026-11-02T18:07:00' };
    cargar([atencionApi([primero, adicional])]);
    expect(salon.atencionDe(15)?.envioCocinaEn).toBe(Date.parse('2026-11-02T18:01:00Z'));
  });

  it('crea la atención y guarda desde el primer producto', () => {
    cargar([]);
    salon.abrirMesa(5).subscribe((atencion) => expect(atencion.id).toBe(15));
    const crear = http.expectOne(`${base}/atenciones`);
    expect(crear.request.body).toEqual({ tipo: 'MESA', mesaId: 5, cantidadComensales: 1 });
    crear.flush(atencionApi());
    http.expectOne(`${base}/mesas`).flush([mesaApi('OCUPADA')]);
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    const guardar = http.expectOne(`${base}/atenciones/15/pedidos`);
    expect(guardar.request.body.enviar).toBe(false);
    expect(guardar.request.body.lineas[0].productoId).toBe(11);
    expect(salon.guardando()).toBe(true);
    guardar.flush(pedidoApi());
    expect(salon.guardando()).toBe(false);
    expect(salon.lineasDe(15)[0].pedidoId).toBe(1);
  });

  it('recupera borrador tras recarga y edita el mismo pedido', () => {
    // Servicio recién creado: la única fuente del borrador es la respuesta HTTP.
    cargar([atencionApi([pedidoApi()])]);
    expect(salon.lineasDe(15)).toHaveLength(1);
    expect(salon.lineasDe(15)[0]).toMatchObject({
      estado: 'BORRADOR',
      pedidoId: 1,
      observacion: 'Sin ají',
    });
    salon.abrirMesa(5).subscribe();
    http.expectOne(`${base}/atenciones/15`).flush(atencionApi([pedidoApi()]));
    expect(salon.lineasDe(15)).toHaveLength(1);
    salon.guardarNota(salon.lineasDe(15)[0].id, 'Sin cebolla');
    const editar = http.expectOne(`${base}/pedidos/1`);
    expect(editar.request.method).toBe('PUT');
    expect(editar.request.body.lineas[0].observacion).toBe('Sin cebolla');
    editar.flush(conNota(pedidoApi(), 'Sin cebolla'));
    http.expectNone(`${base}/atenciones/15/pedidos`);
  });

  it('persiste cantidad, nota y eliminación de la última línea', () => {
    cargar([atencionApi([pedidoApi()])]);
    const id = salon.lineasDe(15)[0].id;
    salon.cambiarCantidad(id, 1);
    const cantidad = http.expectOne(`${base}/pedidos/1`);
    expect(cantidad.request.body.lineas[0].cantidad).toBe(2);
    cantidad.flush({ ...pedidoApi(), detalles: [{ ...pedidoApi().detalles[0], cantidad: 2 }] });
    salon.guardarNota(id, '  Sin sal  ');
    const nota = http.expectOne(`${base}/pedidos/1`);
    expect(nota.request.body.lineas[0].observacion).toBe('Sin sal');
    nota.flush(conNota(pedidoApi(), 'Sin sal'));
    salon.anular(id);
    const quitar = http.expectOne(`${base}/pedidos/1`);
    expect(quitar.request.body.lineas).toEqual([]);
    quitar.flush({ ...pedidoApi(), detalles: [] });
    expect(salon.lineasDe(15)).toHaveLength(0);
  });

  it('serializa toques rápidos sin duplicar borrador ni perder la nota', () => {
    cargar([atencionApi()]);
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    const id = salon.lineasDe(15)[0].id;
    salon.guardarNota(id, 'Sin sal');
    salon.cambiarCantidad(id, 1);
    const primero = http.expectOne(`${base}/atenciones/15/pedidos`);
    http.expectNone(`${base}/pedidos/1`);
    primero.flush(pedidoApi());
    const nota = http.expectOne(`${base}/pedidos/1`);
    expect(nota.request.body.lineas[0].observacion).toBe('Sin sal');
    nota.flush(conNota(pedidoApi(), 'Sin sal'));
    const cantidad = http.expectOne(`${base}/pedidos/1`);
    expect(cantidad.request.body.lineas[0]).toMatchObject({ cantidad: 2, observacion: 'Sin sal' });
    cantidad.flush({
      ...pedidoApi(),
      detalles: [{ ...pedidoApi().detalles[0], cantidad: 2, observacion: 'Sin sal' }],
    });
    expect(salon.lineasDe(15)[0]).toMatchObject({ id, cantidad: 2, observacion: 'Sin sal' });
    expect(salon.guardando()).toBe(false);
  });

  it('espera guardado, envía el mismo borrador y el siguiente crea otro', () => {
    cargar([atencionApi()]);
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(1));
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(0));
    http.expectOne(`${base}/atenciones/15/pedidos`).flush(pedidoApi());
    const ultimo = http.expectOne(`${base}/pedidos/1`);
    expect(ultimo.request.body.enviar).toBe(false);
    ultimo.flush(pedidoApi());
    http.expectOne(`${base}/pedidos/1/envio`).flush(pedidoApi(1, 'ENVIADO_COCINA'));
    expect(salon.lineasDe(15)[0].estado).toBe('EN_COCINA');
    expect(salon.enviando()).toBe(false);
    salon.agregarPlato(15, { id: 12, nombre: 'Ají de gallina', precio: 22 }, 'Ejecutivo');
    http.expectOne(`${base}/atenciones/15/pedidos`).flush(pedidoApi(2));
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(1));
    http.expectOne(`${base}/pedidos/2`).flush(pedidoApi(2));
    http.expectOne(`${base}/pedidos/2/envio`).flush(pedidoApi(2, 'ENVIADO_COCINA'));
    expect(new Set(salon.lineasDe(15).map((l) => l.pedidoId))).toEqual(new Set([1, 2]));
  });

  it('no envía si falla guardado y permite reintentar', () => {
    cargar([atencionApi([pedidoApi()])]);
    salon.enviarACocina(15).subscribe((n) => expect(n).toBe(0));
    http
      .expectOne(`${base}/pedidos/1`)
      .flush({ detail: 'Sin conexión' }, { status: 503, statusText: 'Unavailable' });
    http.expectNone(`${base}/pedidos/1/envio`);
    expect(salon.lineasDe(15)[0].estado).toBe('BORRADOR');
    expect(salon.enviando()).toBe(false);
    salon.enviarACocina(15).subscribe();
    http.expectOne(`${base}/pedidos/1`).flush(pedidoApi());
    http.expectOne(`${base}/pedidos/1/envio`).flush(pedidoApi(1, 'ENVIADO_COCINA'));
  });

  it('cancela pendiente, excluye del total y agrega reemplazo', () => {
    cargar([atencionApi([pedidoApi(1, 'ENVIADO_COCINA')])]);
    salon.anular('p-1');
    const cancelar = http.expectOne(`${base}/pedidos/1/detalles/1/cancelacion`);
    expect(cancelar.request.method).toBe('POST');
    cancelar.flush({
      ...pedidoApi(1, 'ENVIADO_COCINA'),
      detalles: [{ ...pedidoApi().detalles[0], estadoItem: 'CANCELADO' }],
    });
    expect(salon.lineasDe(15)[0].estado).toBe('ANULADO');
    expect(salon.totalDe(15)).toBe(0);
    salon.agregarPlato(15, { id: 12, nombre: 'Ají de gallina', precio: 22 }, 'Ejecutivo');
    http.expectOne(`${base}/atenciones/15/pedidos`).flush(pedidoApi(2));
    expect(salon.lineasDe(15)).toHaveLength(2);
  });

  it('PREPARADO no se cancela desde el celular', () => {
    cargar([
      atencionApi([
        {
          ...pedidoApi(1, 'ENVIADO_COCINA'),
          detalles: [{ ...pedidoApi().detalles[0], estadoCocina: 'PREPARADO' }],
        },
      ]),
    ]);
    salon.anular('p-1');
    http.expectNone(`${base}/pedidos/1/detalles/1/cancelacion`);
    expect(salon.aviso()).toContain('no se puede anular');
    expect(salon.totalDe(15)).toBe(26);
  });

  it('conserva línea si el servidor rechaza cancelar con 409', () => {
    cargar([atencionApi([pedidoApi(1, 'ENVIADO_COCINA')])]);
    salon.anular('p-1');
    http
      .expectOne(`${base}/pedidos/1/detalles/1/cancelacion`)
      .flush({ detail: 'El plato ya está preparado' }, { status: 409, statusText: 'Conflict' });
    expect(salon.lineasDe(15)[0].estado).toBe('EN_COCINA');
    expect(salon.totalDe(15)).toBe(26);
    expect(salon.aviso()).toContain('preparado');
  });

  it('no abre otra atención sobre mesa ocupada ajena', () => {
    cargar([], 'OCUPADA');
    salon.abrirMesa(5).subscribe({ error: () => {} });
    http.expectNone(`${base}/atenciones`);
    expect(salon.aviso()).toContain('otro mesero');
  });

  it('propaga el error al listar atenciones', () => {
    let fallo = false;
    salon.cargar().subscribe({
      error: () => {
        fallo = true;
      },
    });
    responderTurno();
    http.expectOne(`${base}/mesas`).flush([mesaApi('DISPONIBLE')]);
    http.expectOne((r) => r.url === `${base}/cartas/vigente`).flush(null);
    http.expectOne(`${base}/atenciones`).flush({}, { status: 403, statusText: 'Forbidden' });
    expect(fallo).toBe(true);
  });

  it('actualizar nombre para llevar no sobrescribe productos con una respuesta anterior', () => {
    cargar([{ ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null }]);
    salon.nombrarLlevar(15, '  aNA   mARÍA  ').subscribe();
    const nombre = http.expectOne(`${base}/atenciones/15`);
    expect(nombre.request.body).toEqual({ nombreCliente: 'Ana María' });
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    http.expectOne(`${base}/atenciones/15/pedidos`).flush(pedidoApi());
    // La respuesta del nombre no contenía el producto recién guardado.
    nombre.flush({ ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null, nombreCliente: 'Ana María' });
    expect(salon.atencionDe(15)?.cliente).toBe('Ana María');
    expect(salon.lineasDe(15)).toHaveLength(1);
    expect(salon.lineasDe(15)[0].pedidoId).toBe(1);
  });

  it('cargar el salón mientras guarda conserva los cambios sin duplicar el borrador', () => {
    cargar([atencionApi([pedidoApi()])]);
    salon.guardarNota(salon.lineasDe(15)[0].id, 'Sin cebolla');
    const nota = http.expectOne(`${base}/pedidos/1`);
    cargar([atencionApi([pedidoApi()])]);
    expect(salon.lineasDe(15)).toHaveLength(1);
    expect(salon.lineasDe(15)[0].observacion).toBe('Sin cebolla');
    nota.flush(conNota(pedidoApi(), 'Sin cebolla'));
    expect(salon.guardando()).toBe(false);
  });

  it('crea para llevar sin mesa falsa', () => {
    cargar([]);
    salon.nuevoLlevar().subscribe((atencion) => {
      expect(atencion.paraLlevar).toBe(true);
      expect(atencion.mesaId).toBeNull();
    });
    const crear = http.expectOne(`${base}/atenciones`);
    expect(crear.request.body.mesaId).toBeUndefined();
    crear.flush({ ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null });
  });

  it('al salir sin productos libera la mesa según la confirmación del servidor', () => {
    cargar([atencionApi()]);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    // No se muestra libre antes de confirmar en SQL.
    expect(salon.mesas()[0].estado).toBe('OCUPADA');
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi(), estado: 'CERRADA' });
    expect(salon.mesas()[0]).toMatchObject({ estado: 'LIBRE', atencionId: null });
    expect(salon.atencionDe(15)).toBeUndefined();
  });

  it('salir de un pedido para llevar vacío lo quita del listado sin afectar mesas', () => {
    const llevar = { ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null };
    cargar([llevar], 'DISPONIBLE');
    const mesas = salon.mesas();
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    expect(salon.atencionDe(15)).toBeDefined();
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...llevar, estado: 'CERRADA' });
    expect(salon.atencionDe(15)).toBeUndefined();
    expect(salon.mesas()).toEqual(mesas);
  });

  it('conserva para llevar si contiene productos en borrador', () => {
    cargar([{ ...atencionApi([pedidoApi()]), tipo: 'PARA_LLEVAR', mesa: null }], 'DISPONIBLE');
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectNone(`${base}/atenciones/15/salida`);
    expect(salon.atencionDe(15)?.paraLlevar).toBe(true);
    expect(salon.lineasDe(15)).toHaveLength(1);
  });

  it('quitar todos los productos para llevar espera el guardado antes de cerrar', () => {
    const llevar = { ...atencionApi(), tipo: 'PARA_LLEVAR', mesa: null };
    cargar([{ ...llevar, pedidos: [pedidoApi()] }], 'DISPONIBLE');
    salon.anular(salon.lineasDe(15)[0].id);
    const quitar = http.expectOne(`${base}/pedidos/1`);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectNone(`${base}/atenciones/15/salida`);
    quitar.flush({ ...pedidoApi(), detalles: [] });
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...llevar, estado: 'CERRADA' });
    expect(salon.atencionDe(15)).toBeUndefined();
  });

  it('cierra para llevar al salir con todos sus platos anulados antes de preparar', () => {
    const cancelado = {
      ...pedidoApi(1, 'ENVIADO_COCINA'),
      detalles: [{ ...pedidoApi().detalles[0], estadoItem: 'CANCELADO' }],
    };
    cargar([{ ...atencionApi([cancelado]), tipo: 'PARA_LLEVAR', mesa: null }], 'DISPONIBLE');
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi([cancelado]), estado: 'CERRADA' });
    expect(salon.atencionDe(15)).toBeUndefined();
  });

  it('quitar todo y salir espera el último guardado antes de liberar', () => {
    cargar([atencionApi([pedidoApi()])]);
    salon.anular(salon.lineasDe(15)[0].id);
    const quitar = http.expectOne(`${base}/pedidos/1`);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectNone(`${base}/atenciones/15/salida`);
    quitar.flush({ ...pedidoApi(), detalles: [] });
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi(), estado: 'CERRADA' });
    expect(salon.mesas()[0].estado).toBe('LIBRE');
  });

  it('salir con productos en borrador no solicita liberar', () => {
    cargar([atencionApi([pedidoApi()])]);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectNone(`${base}/atenciones/15/salida`);
    expect(salon.lineasDe(15)[0].estado).toBe('BORRADOR');
    expect(salon.mesas()[0].estado).toBe('OCUPADA');
  });

  it('al anular todos los enviados libera la mesa según confirmación del servidor', () => {
    const cancelado = {
      ...pedidoApi(1, 'ENVIADO_COCINA'),
      detalles: [{ ...pedidoApi().detalles[0], estadoItem: 'CANCELADO' }],
    };
    cargar([atencionApi([cancelado])]);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi([cancelado]), estado: 'CERRADA' });
    expect(salon.totalDe(15)).toBe(0);
    expect(salon.mesas()[0].estado).toBe('LIBRE');
  });

  it('recibe En preparación y oculta la anulación directa sin perder el pedido', () => {
    cargar([atencionApi([pedidoApi(1, 'ENVIADO_COCINA')])]);
    cambios.next();
    http.expectOne(`${base}/atenciones`).flush([atencionApi([pedidoApi(1, 'EN_PREPARACION')])]);
    http.expectOne(`${base}/mesas`).flush([mesaApi('OCUPADA')]);
    expect(salon.lineasDe(15)[0].estado).toBe('EN_PREPARACION');
    salon.anular(salon.lineasDe(15)[0].id);
    http.expectNone(`${base}/pedidos/1/detalles/1/cancelacion`);
    expect(salon.aviso()).toContain('no se puede anular');
  });

  it.each(['EN_PREPARACION', 'PREPARADO'])('anula una bebida en %s mientras el pedido completo sigue en preparación', (estado) => {
    const pedido = pedidoApi(1, 'EN_PREPARACION');
    pedido.detalles[0] = { ...pedido.detalles[0], bebida: true, nombre: 'Inca Kola', estadoCocina: estado };
    cargar([atencionApi([pedido])]);
    expect(salon.lineasDe(15)[0].bebida).toBe(true);
    salon.anular('p-1');
    http.expectOne(`${base}/pedidos/1/detalles/1/cancelacion`).flush({
      ...pedido,
      estado: 'CANCELADO',
      detalles: [{ ...pedido.detalles[0], estadoItem: 'CANCELADO' }],
    });
    expect(salon.lineasDe(15)[0].estado).toBe('ANULADO');
    expect(salon.totalDe(15)).toBe(0);
  });

  it('rechaza anular una bebida cuando cocina confirmó el pedido completo', () => {
    const pedido = pedidoApi(1, 'PREPARADO');
    pedido.detalles[0] = { ...pedido.detalles[0], bebida: true, nombre: 'Inca Kola', estadoCocina: 'PREPARADO' };
    cargar([atencionApi([pedido])]);
    salon.anular('p-1');
    http.expectNone(`${base}/pedidos/1/detalles/1/cancelacion`);
    expect(salon.lineasDe(15)[0].estado).toBe('PREPARADO');
  });

  it('actualización de cocina espera los guardados y avisa un plato listo una sola vez', () => {
    cargar([atencionApi([pedidoApi(1, 'ENVIADO_COCINA')])]);
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    const guardar = http.expectOne(`${base}/atenciones/15/pedidos`);
    cambios.next();
    http.expectNone(`${base}/atenciones`);
    guardar.flush(pedidoApi(2));
    const preparado = { ...pedidoApi(1, 'PREPARADO'), detalles: [{ ...pedidoApi().detalles[0], estadoCocina: 'PREPARADO' }] };
    http.expectOne(`${base}/atenciones`).flush([atencionApi([preparado, pedidoApi(2)])]);
    http.expectOne(`${base}/mesas`).flush([mesaApi('OCUPADA')]);
    expect(salon.lineasDe(15).some(l => l.estado === 'BORRADOR')).toBe(true);
    expect(TestBed.inject(MeseroAlertas).lista()).toHaveLength(1);
    cambios.next();
    http.expectOne(`${base}/atenciones`).flush([atencionApi([preparado, pedidoApi(2)])]);
    http.expectOne(`${base}/mesas`).flush([mesaApi('OCUPADA')]);
    expect(TestBed.inject(MeseroAlertas).lista()).toHaveLength(1);
  });

  it('no libera si otro dispositivo agregó productos antes de comprobar la salida', () => {
    cargar([atencionApi()]);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectOne(`${base}/atenciones/15/salida`).flush(atencionApi([pedidoApi()]));
    expect(salon.mesas()[0].estado).toBe('OCUPADA');
    expect(salon.lineasDe(15)).toHaveLength(1);
  });

  it('si falla la salida mantiene la mesa ocupada y permite reintentar', () => {
    cargar([atencionApi()]);
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(false));
    http
      .expectOne(`${base}/atenciones/15/salida`)
      .flush({}, { status: 503, statusText: 'Unavailable' });
    expect(salon.mesas()[0].estado).toBe('OCUPADA');
    salon.salirDeMesa(15).subscribe((permitir) => expect(permitir).toBe(true));
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi(), estado: 'CERRADA' });
  });

  it('no permite agregar productos mientras se confirma la salida vacía ni duplica la petición', () => {
    cargar([atencionApi()]);
    salon.salirDeMesa(15).subscribe();
    salon.salirDeMesa(15).subscribe();
    salon.agregarPlato(15, lomo, 'Ejecutivo');
    expect(salon.lineasDe(15)).toHaveLength(0);
    http.expectNone(`${base}/atenciones/15/pedidos`);
    http.expectOne(`${base}/atenciones/15/salida`).flush({ ...atencionApi(), estado: 'CERRADA' });
  });

  function cargar(
    atenciones: AtencionApi[],
    estado = atenciones.length ? 'OCUPADA' : 'DISPONIBLE',
  ): void {
    salon.cargar().subscribe();
    responderTurno();
    http.expectOne(`${base}/mesas`).flush([mesaApi(estado)]);
    http.expectOne(`${base}/atenciones`).flush(atenciones);
    http
      .expectOne((r) => r.url === `${base}/cartas/vigente`)
      .flush({
        id: 1,
        nombre: 'Almuerzo',
        ambito: 'RESTAURANTE',
        fecha: '2026-11-02',
        estado: 'ACTIVA',
        vigente: true,
        detalles: [],
      });
  }
  function responderTurno(): void {
    http.expectOne(`${base}/turnos/actual`).flush({
      id: 3,
      ambito: 'RESTAURANTE',
      unidad: 'Restaurante',
      estado: 'ABIERTO',
      horaInicio: '12:00',
      horaFin: '23:00',
      responsable: 'Ana',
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
function atencionApi(pedidos: PedidoApi[] = []): AtencionApi {
  return {
    atencionId: 15,
    codigoVisual: '#015',
    tipo: 'MESA',
    mesa: { id: 5, numero: '5', zona: 'Salón Principal' },
    nombreCliente: null,
    cantidadComensales: 1,
    horaInicio: '2026-11-02T18:00:00',
    estado: 'ABIERTA',
    meseroResponsable: 'Luis Pérez',
    pedidos,
  };
}
function pedidoApi(id = 1, estado = 'BORRADOR'): PedidoApi {
  return {
    id,
    atencionId: 15,
    estado,
    fechaCreacion: '2026-11-02T18:00:00',
    fechaEnvio: estado === 'BORRADOR' ? null : '2026-11-02T18:01:00',
    detalles: [
      {
        id,
        productoId: id === 1 ? 11 : 12,
        nombre: id === 1 ? 'Lomo saltado' : 'Ají de gallina',
        cantidad: 1,
        precioUnitario: id === 1 ? 26 : 22,
        observacion: 'Sin ají',
        comensalNumero: 1,
        estadoItem: 'ACTIVO',
        estadoCocina: 'PENDIENTE',
        padreId: null,
      },
    ],
  };
}
function conNota(pedido: PedidoApi, observacion: string): PedidoApi {
  return { ...pedido, detalles: pedido.detalles.map((d) => ({ ...d, observacion })) };
}
