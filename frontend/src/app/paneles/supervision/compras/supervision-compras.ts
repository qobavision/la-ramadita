import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, fromEvent } from 'rxjs';
import { mensajeDeError } from '../../../core/errores/api-error';
import { ComprasService } from '../../../inventario/compras.service';
import { InsumosService } from '../../../inventario/insumos.service';
import { MovimientosService } from '../../../inventario/movimientos.service';
import { ProveedoresService } from '../../../inventario/proveedores.service';
import { coincideBusqueda } from '../../../shared/texto/busqueda';
import { LONGITUD_CELULAR, longitudDocumento, recortarDigitos } from '../../../shared/texto/documento-peru';
import { Dialogo } from '../../../shared/ui/dialogo/dialogo';
import { EncabezadoPagina } from '../../../shared/ui/encabezado-pagina/encabezado-pagina';
import { Icono } from '../../../shared/ui/icono/icono';
import { OpcionSegmento, Segmento } from '../../../shared/ui/segmento/segmento';
import { Paginacion, paginaValida, recortePagina, tamanoPaginaDe } from '../../../shared/ui/paginacion/paginacion';
import { ColumnaTabla, TablaListado } from '../../../shared/ui/tabla-listado/tabla-listado';
import {
  CompraDemo,
  LineaCompra,
  ProveedorDemo,
  TipoDocumento,
  abreviarUnidad,
  claseEstadoCompra,
  estadoCompraDe,
  estadoItemCompraDe,
  fechaHoyLocal,
  formatoCantidad,
  formatoSoles,
  pendienteDe,
  resumenInsumosDe,
  totalCompraDe,
} from '../datos/supervision.models';

type VistaCompras = 'compras' | 'recepcion' | 'proveedores';
type FiltroRecepcion = 'pendientes' | 'recibidas';

function textoBusqueda(valor: string): string {
  return valor.trim();
}

function contiene(campo: string | null | undefined, texto: string): boolean {
  return coincideBusqueda(campo, texto);
}

function coincideCompra(compra: CompraDemo, texto: string): boolean {
  const contenido = compra.lineas.map((linea) => linea.insumo).join(' ');
  return (
    contiene(compra.codigo, texto) ||
    contiene(compra.proveedor, texto) ||
    contiene(contenido, texto) ||
    contiene(compra.fecha, texto) ||
    contiene(estadoCompraDe(compra), texto)
  );
}

function coincideRecepcion(compra: CompraDemo, texto: string, documentoProveedor: string): boolean {
  const productos = compra.lineas.map((linea) => linea.insumo).join(' ');
  return (
    contiene(compra.proveedor, texto) ||
    contiene(documentoProveedor, texto) ||
    contiene(productos, texto) ||
    contiene(compra.codigo, texto)
  );
}

function coincideProveedor(proveedor: ProveedorDemo, texto: string): boolean {
  return (
    contiene(proveedor.nombre, texto) ||
    contiene(proveedor.tipoDocumento, texto) ||
    contiene(proveedor.documento, texto) ||
    contiene(`${proveedor.tipoDocumento} ${proveedor.documento}`, texto) ||
    contiene(proveedor.telefono, texto) ||
    contiene(proveedor.contacto, texto)
  );
}

interface LineaFormulario {
  clave: number;
  insumoId: number;
  cantidad: number | null;
  importe: number | null;
}

interface LineaRecepcionForm {
  lineaId: number;
  cantidadAhora: number | null;
  completo: boolean;
}

@Component({
  selector: 'app-supervision-compras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, EncabezadoPagina, Icono, Segmento, TablaListado, Dialogo, Paginacion],
  templateUrl: './supervision-compras.html',
})
export class SupervisionCompras {
  private readonly comprasApi = inject(ComprasService);
  private readonly proveedoresApi = inject(ProveedoresService);
  private readonly insumosApi = inject(InsumosService);
  private readonly movimientosApi = inject(MovimientosService);
  private siguienteClave = 1;

  private readonly ancho = signal(globalThis.innerWidth || 1280);
  private readonly alto = signal(globalThis.innerHeight || 800);

  protected readonly vista = signal<VistaCompras>('compras');
  protected readonly filtroRecepcion = signal<FiltroRecepcion>('pendientes');
  protected readonly busquedaCompra = signal('');
  protected readonly busquedaRecepcion = signal('');
  protected readonly busquedaProveedor = signal('');
  protected readonly paginaCompras = signal(1);
  protected readonly paginaRecepcion = signal(1);
  protected readonly paginaProveedores = signal(1);
  protected readonly compras = this.comprasApi.lista;
  protected readonly proveedores = this.proveedoresApi.lista;
  protected readonly proveedoresActivos = this.proveedoresApi.activos;
  protected readonly insumos = this.insumosApi.lista;
  protected readonly claseCompra = claseEstadoCompra;
  protected readonly estadoDe = estadoCompraDe;
  protected readonly estadoItem = estadoItemCompraDe;
  protected readonly resumenDe = resumenInsumosDe;
  protected readonly totalDe = totalCompraDe;
  protected readonly soles = formatoSoles;
  protected readonly cant = formatoCantidad;
  protected readonly unidadDe = abreviarUnidad;
  protected readonly pendienteDe = pendienteDe;
  protected readonly enviando = signal(false);

  protected readonly vistas: readonly OpcionSegmento<VistaCompras>[] = [
    { valor: 'compras', etiqueta: 'Compras' },
    { valor: 'recepcion', etiqueta: 'Recepciones' },
    { valor: 'proveedores', etiqueta: 'Proveedores' },
  ];

  protected readonly filtrosRecepcion: readonly OpcionSegmento<FiltroRecepcion>[] = [
    { valor: 'pendientes', etiqueta: 'Por recibir' },
    { valor: 'recibidas', etiqueta: 'Recibidas' },
  ];

  protected readonly pendientes = computed(() => this.compras().filter((c) => estadoCompraDe(c) !== 'Recibida'));
  protected readonly recibidas = computed(() => this.compras().filter((c) => estadoCompraDe(c) === 'Recibida'));
  protected readonly listaRecepcion = computed(() =>
    this.filtroRecepcion() === 'recibidas' ? this.recibidas() : this.pendientes(),
  );

  protected readonly recepcionFiltrada = computed(() => {
    const texto = textoBusqueda(this.busquedaRecepcion());
    const base = this.listaRecepcion();
    if (!texto) {
      return base;
    }
    const documentos = new Map(this.proveedores().map((proveedor) => [proveedor.id, proveedor.documento]));
    return base.filter((compra) => coincideRecepcion(compra, texto, documentos.get(compra.proveedorId) ?? ''));
  });

  protected readonly comprasFiltradas = computed(() => {
    const texto = textoBusqueda(this.busquedaCompra());
    const todas = this.compras();
    return texto ? todas.filter((compra) => coincideCompra(compra, texto)) : todas;
  });

  protected readonly proveedoresFiltrados = computed(() => {
    const texto = textoBusqueda(this.busquedaProveedor());
    const todos = this.proveedores();
    return texto ? todos.filter((proveedor) => coincideProveedor(proveedor, texto)) : todos;
  });

  protected readonly vacioCompraPorFiltro = computed(
    () => this.compras().length > 0 && this.comprasFiltradas().length === 0,
  );

  protected readonly vacioRecepcionPorFiltro = computed(
    () => this.listaRecepcion().length > 0 && this.recepcionFiltrada().length === 0,
  );

  protected readonly vacioProveedorPorFiltro = computed(
    () => this.proveedores().length > 0 && this.proveedoresFiltrados().length === 0,
  );

  protected readonly tamanoPagina = computed(() => tamanoPaginaDe(this.ancho(), this.alto()));
  protected readonly paginaComprasVisible = computed(() =>
    paginaValida(this.paginaCompras(), this.comprasFiltradas().length, this.tamanoPagina()),
  );
  protected readonly paginaRecepcionVisible = computed(() =>
    paginaValida(this.paginaRecepcion(), this.recepcionFiltrada().length, this.tamanoPagina()),
  );
  protected readonly paginaProveedoresVisible = computed(() =>
    paginaValida(this.paginaProveedores(), this.proveedoresFiltrados().length, this.tamanoPagina()),
  );
  protected readonly comprasPagina = computed(() =>
    recortePagina(this.comprasFiltradas(), this.paginaCompras(), this.tamanoPagina()),
  );
  protected readonly recepcionPagina = computed(() =>
    recortePagina(this.recepcionFiltrada(), this.paginaRecepcion(), this.tamanoPagina()),
  );
  protected readonly proveedoresPagina = computed(() =>
    recortePagina(this.proveedoresFiltrados(), this.paginaProveedores(), this.tamanoPagina()),
  );

  protected readonly dialogo = signal<'compra' | 'detalle' | 'proveedor' | 'recepcion' | 'eliminar-compra' | 'eliminar-proveedor' | null>(null);
  protected readonly compraId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly compraSel = computed(() => this.compras().find((c) => c.id === this.compraId()) ?? null);
  protected readonly lineasRecepcion = signal<LineaRecepcionForm[]>([]);
  protected readonly compraBorrar = signal<CompraDemo | null>(null);

  protected readonly proveedorSel = signal<ProveedorDemo | null>(null);
  protected readonly proveedorBorrar = signal<ProveedorDemo | null>(null);
  protected readonly proveedorNombre = signal('');
  protected readonly proveedorTipo = signal<TipoDocumento>('RUC');
  protected readonly proveedorDoc = signal('');
  protected readonly proveedorTel = signal('');
  protected readonly proveedorContacto = signal('');
  protected readonly proveedorActivo = signal(true);

  protected readonly compraProveedorId = signal(0);
  protected readonly compraFecha = signal(fechaHoyLocal());
  protected readonly lineasForm = signal<LineaFormulario[]>([]);

  protected readonly totalForm = computed(() =>
    this.lineasForm().reduce((s, l) => s + Number(l.importe ?? 0), 0),
  );

  protected readonly proveedoresParaCompra = computed(() => {
    const activos = this.proveedoresActivos();
    const actual = this.proveedores().find((p) => p.id === this.compraProveedorId());
    if (actual && !actual.activo && !activos.some((p) => p.id === actual.id)) {
      return [actual, ...activos];
    }
    return activos;
  });

  protected readonly columnasCompras: readonly ColumnaTabla[] = [
    { titulo: 'Código' },
    { titulo: 'Proveedor' },
    { titulo: 'Contenido' },
    { titulo: 'Fecha' },
    { titulo: 'Total', numerica: true },
    { titulo: 'Estado', clase: 'sv-col-estado' },
    { titulo: 'Acciones', numerica: true },
  ];

  protected readonly columnasRecepcion: readonly ColumnaTabla[] = [
    { titulo: 'Compra' },
    { titulo: 'Proveedor' },
    { titulo: 'Por recibir' },
    { titulo: 'Estado' },
    { titulo: 'Acción', numerica: true },
  ];

  protected readonly columnasProv: readonly ColumnaTabla[] = [
    { titulo: 'Nombre / Razón social' },
    { titulo: 'Documento' },
    { titulo: 'Celular' },
    { titulo: 'Contacto' },
    { titulo: 'Estado' },
    { titulo: 'Acciones', numerica: true },
  ];

  constructor() {
    fromEvent(window, 'resize')
      .pipe(debounceTime(80), takeUntilDestroyed())
      .subscribe(() => {
        this.ancho.set(window.innerWidth);
        this.alto.set(window.innerHeight);
      });
    this.comprasApi.cargar().subscribe({ error: () => undefined });
    this.proveedoresApi.cargar().subscribe({ error: () => undefined });
    this.insumosApi.cargar().subscribe({ error: () => undefined });
  }

  protected sinRecepcion(compra: CompraDemo): boolean {
    return compra.lineas.every((l) => l.recibido <= 0);
  }

  protected puedeEditar(compra: CompraDemo): boolean {
    return estadoCompraDe(compra) === 'Pendiente' && this.sinRecepcion(compra);
  }

  protected puedeEliminar(compra: CompraDemo): boolean {
    return this.puedeEditar(compra);
  }

  protected actualizarBusquedaCompra(evento: Event): void {
    this.busquedaCompra.set((evento.target as HTMLInputElement).value);
    this.paginaCompras.set(1);
  }

  protected actualizarBusquedaRecepcion(evento: Event): void {
    this.busquedaRecepcion.set((evento.target as HTMLInputElement).value);
    this.paginaRecepcion.set(1);
  }

  protected actualizarBusquedaProveedor(evento: Event): void {
    this.busquedaProveedor.set((evento.target as HTMLInputElement).value);
    this.paginaProveedores.set(1);
  }

  protected cambiarRecepcion(valor: FiltroRecepcion | undefined): void {
    if (!valor || valor === this.filtroRecepcion()) {
      return;
    }
    this.filtroRecepcion.set(valor);
    this.paginaRecepcion.set(1);
  }

  protected irPagina(lista: VistaCompras, pagina: number): void {
    if (lista === 'compras') {
      this.paginaCompras.set(pagina);
    } else if (lista === 'recepcion') {
      this.paginaRecepcion.set(pagina);
    } else {
      this.paginaProveedores.set(pagina);
    }
  }

  protected documentoDe(p: ProveedorDemo): string {
    return `${p.tipoDocumento} ${p.documento}`;
  }

  protected longitudDoc(): number {
    return longitudDocumento(this.proveedorTipo());
  }

  protected ayudaDocumento(): string {
    return this.proveedorTipo() === 'RUC' ? '11 dígitos' : '8 dígitos';
  }

  protected cambiarTipoDocumento(tipo: TipoDocumento): void {
    this.proveedorTipo.set(tipo);
    this.proveedorDoc.set(recortarDigitos(this.proveedorDoc(), longitudDocumento(tipo)));
  }

  protected cambiarDocumento(valor: string): void {
    this.proveedorDoc.set(recortarDigitos(valor, this.longitudDoc()));
  }

  protected cambiarCelular(valor: string): void {
    this.proveedorTel.set(recortarDigitos(valor, LONGITUD_CELULAR));
  }

  protected insumoDe(id: number) {
    return this.insumos().find((i) => i.id === id);
  }

  protected abrirCompra(compra?: CompraDemo): void {
    this.error.set(null);
    this.compraId.set(compra?.id ?? null);
    this.compraProveedorId.set(compra?.proveedorId ?? this.proveedoresActivos()[0]?.id ?? 0);
    this.compraFecha.set(compra?.fecha ?? fechaHoyLocal());
    this.lineasForm.set(
      compra
        ? compra.lineas.map((l) => ({
            clave: this.siguienteClave++,
            insumoId: l.insumoId,
            cantidad: l.cantidad,
            importe: Number((l.cantidad * l.precioUnitario).toFixed(2)),
          }))
        : [this.lineaVacia()],
    );
    this.dialogo.set('compra');
  }

  protected agregarLinea(): void {
    this.lineasForm.update((lista) => [...lista, this.lineaVacia()]);
  }

  protected quitarLinea(clave: number): void {
    this.lineasForm.update((lista) => (lista.length <= 1 ? lista : lista.filter((l) => l.clave !== clave)));
  }

  protected cambiarLinea(clave: number, campo: 'insumoId' | 'cantidad' | 'importe', valor: number): void {
    this.lineasForm.update((lista) => lista.map((l) => (l.clave === clave ? { ...l, [campo]: valor } : l)));
  }

  protected guardarCompra(): void {
    this.enviando.set(true);
    this.error.set(null);
    this.comprasApi
      .guardar({
        id: this.compraId() ?? undefined,
        proveedorId: this.compraProveedorId(),
        lineas: this.lineasForm()
          .filter((l) => l.insumoId)
          .map((l) => {
            const cantidad = Number(l.cantidad ?? 0);
            const importe = Number(l.importe ?? 0);
            return {
              insumoId: l.insumoId,
              cantidad,
              precioUnitario: precioPorUnidad(cantidad, importe),
            };
          }),
      })
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.cerrar();
        },
        error: (error) => {
          this.enviando.set(false);
          this.error.set(mensajeDeError(error, 'No se pudo guardar la compra.'));
        },
      });
  }

  protected ver(compra: CompraDemo): void {
    this.compraId.set(compra.id);
    this.dialogo.set('detalle');
  }

  protected pedirEliminarCompra(compra: CompraDemo): void {
    this.compraBorrar.set(compra);
    this.error.set(null);
    this.dialogo.set('eliminar-compra');
  }

  protected confirmarEliminarCompra(): void {
    const compra = this.compraBorrar();
    if (!compra) {
      return;
    }
    this.enviando.set(true);
    this.comprasApi.cancelar(compra.id).subscribe({
      next: () => {
        this.enviando.set(false);
        this.cerrar();
      },
      error: (error) => {
        this.enviando.set(false);
        this.error.set(mensajeDeError(error, 'No se pudo cancelar la compra.'));
      },
    });
  }

  protected abrirRecepcion(compra: CompraDemo): void {
    this.compraId.set(compra.id);
    this.error.set(null);
    this.lineasRecepcion.set(
      compra.lineas.map((l) => {
        const pendiente = pendienteDe(l);
        return {
          lineaId: l.id,
          cantidadAhora: pendiente > 0 ? pendiente : 0,
          completo: pendiente > 0,
        };
      }),
    );
    this.dialogo.set('recepcion');
  }

  protected formRecepcion(lineaId: number): LineaRecepcionForm | undefined {
    return this.lineasRecepcion().find((l) => l.lineaId === lineaId);
  }

  protected marcarCompleto(linea: LineaCompra, marcado: boolean): void {
    const pendiente = pendienteDe(linea);
    this.lineasRecepcion.update((lista) =>
      lista.map((l) =>
        l.lineaId === linea.id
          ? { ...l, completo: marcado, cantidadAhora: marcado ? pendiente : l.cantidadAhora }
          : l,
      ),
    );
  }

  protected cambiarCantidadAhora(linea: LineaCompra, valor: number): void {
    const pendiente = pendienteDe(linea);
    const cantidad = Number(valor);
    this.lineasRecepcion.update((lista) =>
      lista.map((l) =>
        l.lineaId === linea.id
          ? { ...l, cantidadAhora: valor, completo: cantidad === pendiente && cantidad > 0 }
          : l,
      ),
    );
  }

  protected confirmarRecepcion(): void {
    const compra = this.compraSel();
    if (!compra) {
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.comprasApi
      .recibir(
        compra.id,
        this.lineasRecepcion().map((l) => ({
          compraDetalleId: l.lineaId,
          cantidad: Number(l.cantidadAhora ?? 0),
        })),
      )
      .subscribe({
        next: () => {
          this.insumosApi.cargar().subscribe({ error: () => undefined });
          this.movimientosApi.cargar().subscribe({ error: () => undefined });
          this.enviando.set(false);
          this.cerrar();
        },
        error: (error) => {
          this.enviando.set(false);
          this.error.set(mensajeDeError(error, 'No se pudo confirmar la recepción.'));
        },
      });
  }

  protected abrirProveedor(fila?: ProveedorDemo): void {
    this.proveedorSel.set(fila ?? null);
    this.proveedorNombre.set(fila?.nombre ?? '');
    this.proveedorTipo.set(fila?.tipoDocumento ?? 'RUC');
    this.proveedorDoc.set(fila?.documento ?? '');
    this.proveedorTel.set(fila?.telefono ?? '');
    this.proveedorContacto.set(fila?.contacto ?? '');
    this.proveedorActivo.set(fila?.activo ?? true);
    this.error.set(null);
    this.dialogo.set('proveedor');
  }

  protected guardarProveedor(): void {
    this.enviando.set(true);
    this.error.set(null);
    this.proveedoresApi
      .guardar({
        id: this.proveedorSel()?.id,
        nombre: this.proveedorNombre(),
        tipoDocumento: this.proveedorTipo(),
        documento: this.proveedorDoc(),
        telefono: this.proveedorTel().trim(),
        contacto: this.proveedorContacto().trim(),
        activo: this.proveedorActivo(),
      })
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.cerrar();
        },
        error: (error) => {
          this.enviando.set(false);
          this.error.set(mensajeDeError(error, 'No se pudo guardar el proveedor.'));
        },
      });
  }

  protected pedirEliminarProveedor(fila: ProveedorDemo): void {
    this.proveedorBorrar.set(fila);
    this.error.set(null);
    this.dialogo.set('eliminar-proveedor');
  }

  protected confirmarEliminarProveedor(): void {
    const fila = this.proveedorBorrar();
    if (!fila) {
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.proveedoresApi.archivar(fila.id).subscribe({
      next: () => {
        this.enviando.set(false);
        this.cerrar();
      },
      error: (error) => {
        this.enviando.set(false);
        this.error.set(mensajeDeError(error, 'No se pudo eliminar el proveedor.'));
      },
    });
  }

  protected cerrar(): void {
    this.dialogo.set(null);
    this.compraId.set(null);
    this.compraBorrar.set(null);
    this.lineasRecepcion.set([]);
    this.proveedorSel.set(null);
    this.proveedorBorrar.set(null);
    this.error.set(null);
    this.enviando.set(false);
  }

  private lineaVacia(): LineaFormulario {
    return { clave: this.siguienteClave++, insumoId: 0, cantidad: null, importe: null };
  }
}

function precioPorUnidad(cantidad: number, importe: number): number {
  if (!(cantidad > 0)) {
    return 0;
  }
  return Number((importe / cantidad).toFixed(4));
}
