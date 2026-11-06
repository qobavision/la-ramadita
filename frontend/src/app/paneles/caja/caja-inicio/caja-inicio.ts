import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../auth/auth.service';
import { mensajeDeError } from '../../../core/errores/api-error';
import { Dialogo } from '../../../shared/ui/dialogo/dialogo';
import { Icono } from '../../../shared/ui/icono/icono';
import { Segmento } from '../../../shared/ui/segmento/segmento';
import { TablaListado } from '../../../shared/ui/tabla-listado/tabla-listado';
import { CajaBoleta } from '../comprobante/caja-boleta';
import { CajaPrecuenta } from '../comprobante/caja-precuenta';
import { imprimirBoleta, imprimirPrecuenta } from '../comprobante/imprimir-boleta';
import { CajaService } from '../datos/caja.service';
import { nombreClienteDemo } from '../datos/cliente-demo';
import {
  BoletaCaja,
  centimos,
  CuentaCaja,
  decimal,
  fechaCaja,
  horaCaja,
  MetodoPago,
  METODOS_PAGO,
  PrecuentaCaja,
  SesionCaja,
  soles,
  totalCuenta,
} from '../datos/caja.models';

type Filtro = 'todas' | 'mesas' | 'llevar';
type ModoCobro = 'completa' | 'productos';
interface FilaPago {
  metodo: MetodoPago;
  importe: string;
  referencia: string;
}

@Component({
  selector: 'app-caja-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    Icono,
    Dialogo,
    Segmento,
    TablaListado,
    CajaBoleta,
    CajaPrecuenta,
  ],
  templateUrl: './caja-inicio.html',
})
export class CajaInicio {
  protected readonly cajaApi = inject(CajaService);
  private readonly destruccion = inject(DestroyRef);
  protected readonly cargandoPrecuenta = signal(false);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly vista = inject(ActivatedRoute).snapshot.data['vista'] as
    'cobros' | 'comprobantes' | 'control';
  protected readonly dinero = soles;
  protected readonly hora = horaCaja;
  protected readonly fecha = fechaCaja;
  protected readonly total = totalCuenta;
  protected readonly metodos = METODOS_PAGO;
  protected readonly nombre = computed(() => {
    const u = this.auth.usuario();
    return u ? [u.nombre, u.apellido].filter(Boolean).join(' ') : 'Cajero';
  });
  protected readonly correo = computed(
    () => this.auth.usuario()?.empleado?.correoPersonal || this.auth.usuario()?.username || '',
  );
  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );
  protected readonly titulo =
    this.vista === 'comprobantes'
      ? 'Comprobantes'
      : this.vista === 'control'
        ? 'Mi caja'
        : 'Cobros';
  protected readonly busqueda = signal('');
  protected readonly filtro = signal<Filtro>('todas');
  protected readonly filtros = [
    { valor: 'todas', etiqueta: 'Todas' },
    { valor: 'mesas', etiqueta: 'Mesas' },
    { valor: 'llevar', etiqueta: 'Para llevar' },
  ] as const;
  protected readonly cuentas = computed(() =>
    this.cajaApi
      .pendientes()
      .filter(
        (c) =>
          (this.filtro() === 'todas' ||
            (this.filtro() === 'mesas' && c.mesa !== null) ||
            (this.filtro() === 'llevar' && c.mesa === null)) &&
          coincide([c.mesa ? 'Mesa ' + c.mesa : '', c.cliente].join(' '), this.busqueda()),
      ),
  );
  protected readonly elegidaId = signal<number | null>(this.cajaApi.pendientes()[0]?.id ?? null);
  protected readonly elegida = computed(() =>
    this.cajaApi.cuentas().find((c) => c.id === this.elegidaId()),
  );
  protected readonly saldo = computed(() =>
    this.elegidaId() == null ? 0 : this.cajaApi.saldo(this.elegidaId()!),
  );
  protected readonly modo = signal<ModoCobro>('completa');
  protected readonly productos = signal<Record<string, number>>({});
  protected readonly objetivo = computed(() => {
    const cuenta = this.elegida();
    if (!cuenta) return 0;
    return this.modo() === 'completa'
      ? this.saldo()
      : cuenta.productos.reduce((s, p) => s + p.precio * (this.productos()[p.id] ?? 0), 0);
  });
  protected readonly filasPago = signal<FilaPago[]>([]);
  protected readonly recibido = signal('');
  protected readonly asignado = computed(() =>
    this.filasPago().reduce((s, p) => s + (centimos(p.importe) ?? 0), 0),
  );
  protected readonly efectivo = computed(() =>
    this.filasPago()
      .filter((p) => p.metodo === 'Efectivo')
      .reduce((s, p) => s + (centimos(p.importe) ?? 0), 0),
  );
  protected readonly vuelto = computed(() =>
    Math.max(0, (centimos(this.recibido()) ?? 0) - this.efectivo()),
  );
  protected readonly errorRecibido = computed(() => {
    if (!this.efectivo()) return '';
    const importe = centimos(this.recibido());
    return importe === null
      ? 'Ingresa un monto válido.'
      : importe < this.efectivo()
        ? 'Ingresa al menos ' + soles(this.efectivo()) + '.'
        : '';
  });
  protected readonly puedeCobrar = computed(
    () =>
      this.objetivo() > 0 &&
      this.elegida()?.cobrable !== false &&
      this.objetivo() <= this.saldo() &&
      this.asignado() === this.objetivo() &&
      this.filasPago().every((p) => (centimos(p.importe) ?? 0) > 0) &&
      (!this.efectivo() || (centimos(this.recibido()) ?? -1) >= this.efectivo()),
  );
  protected readonly error = signal('');
  protected readonly aviso = this.cajaApi.aviso;
  protected readonly boleta = signal<BoletaCaja | null>(null);
  protected readonly precuenta = signal<PrecuentaCaja | null>(null);
  protected readonly recienPagada = signal(false);
  protected readonly comprobantes = computed(() =>
    [...this.cajaApi.boletas()]
      .reverse()
      .filter((b) =>
        coincide(
          [
            b.numero,
            b.cliente,
            b.documento,
            b.cuenta.mesa ? 'Mesa ' + b.cuenta.mesa : 'Para llevar',
            b.cuenta.codigo,
          ].join(' '),
          this.busqueda(),
        ),
      ),
  );
  protected readonly columnas = [
    { titulo: 'Comprobante' },
    { titulo: 'Mesa / pedido' },
    { titulo: 'Cliente' },
    { titulo: 'Total', numerica: true },
    { titulo: 'Acciones', numerica: true },
  ];
  protected readonly actividad = computed(() =>
    [
      ...this.cajaApi
        .cobros()
        .filter((p) => this.cajaApi.caja().abierta && p.cajaId === this.cajaApi.caja().id)
        .map((p) => ({
          id: 'p' + p.id,
          titulo:
            'Cobro · ' + this.etiqueta(this.cajaApi.cuentas().find((c) => c.id === p.cuentaId)!),
          detalle: p.partes.map((p) => p.metodo).join(' + '),
          fecha: p.fecha,
          importe: p.partes.reduce((s, p) => s + p.importe, 0),
          tipo: 'Cobro',
        })),
      ...this.cajaApi.movimientos().map((m) => ({
        id: 'm' + m.id,
        titulo: m.motivo,
        detalle: 'Movimiento de efectivo',
        fecha: m.fecha,
        importe: m.tipo === 'Egreso' ? -m.importe : m.importe,
        tipo: m.tipo,
      })),
    ].sort((a, b) => b.fecha - a.fecha),
  );
  protected readonly modal = signal<'movimiento' | 'cierre' | 'apertura' | null>(null);
  protected readonly contado = signal('');
  protected readonly diferencia = computed(
    () => (centimos(this.contado()) ?? 0) - this.cajaApi.efectivoEsperado(),
  );
  protected cliente = '';
  protected documento = '';
  protected tipoMovimiento: 'Ingreso' | 'Egreso' = 'Egreso';
  protected importeMovimiento = '';
  protected motivo = '';
  protected observacion = '';
  protected fondo = '200.00';

  constructor() {
    effect(() => {
      if (this.boleta() || this.cajaApi.cargando()) return;
      const pendientes = this.cajaApi.pendientes();
      if (!pendientes.some((c) => c.id === this.elegidaId()))
        this.elegir(pendientes[0]?.id ?? null);
    });
  }
  protected etiqueta(cuenta: CuentaCaja): string {
    return cuenta.mesa ? 'Mesa ' + cuenta.mesa : 'Para llevar · ' + cuenta.cliente;
  }
  protected espera(cuenta: CuentaCaja): string {
    return Math.max(0, Math.floor((Date.now() - cuenta.creadaEn) / 60_000)) + ' min';
  }
  protected elegir(id: number | null): void {
    this.elegidaId.set(id);
    this.modo.set('completa');
    this.productos.set({});
    this.cliente = this.elegida()?.cliente ?? '';
    this.documento = '';
    this.nombreAutocompletado = '';
    this.error.set('');
    this.sincronizarPago();
  }
  protected cambiarModo(modo: ModoCobro): void {
    if (this.modo() === modo) return;
    this.modo.set(modo);
    this.productos.set({});
    this.sincronizarPago();
  }
  protected seleccionarProducto(id: string, valor: string | number): void {
    const cantidad = Number(valor);
    const disponible = this.cajaApi.cantidadPendiente(this.elegidaId()!, id);
    this.productos.update((p) => ({
      ...p,
      [id]: Number.isInteger(cantidad) ? Math.min(disponible, Math.max(0, cantidad)) : 0,
    }));
    this.sincronizarPago();
  }
  private nombreAutocompletado = '';
  protected cambiarDni(valor: string): void {
    this.documento = valor;
    if (this.cliente === this.nombreAutocompletado) this.cliente = '';
    const nombre = nombreClienteDemo(valor);
    this.nombreAutocompletado = nombre ?? '';
    if (nombre) this.cliente = nombre;
  }
  protected verPrecuenta(): void {
    if (this.cargandoPrecuenta()) return;
    this.error.set('');
    this.cargandoPrecuenta.set(true);
    this.cajaApi
      .precuenta(this.elegidaId()!)
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.cargandoPrecuenta.set(false)),
      )
      .subscribe({
        next: (p) => this.precuenta.set(p),
        error: (e) => this.error.set(mensajeDeError(e, 'No se puede abrir la precuenta.')),
      });
  }
  protected imprimirPrecuenta(documento: PrecuentaCaja): void {
    imprimirPrecuenta(documento);
  }
  private sincronizarPago(): void {
    this.filasPago.set([
      {
        metodo: 'Efectivo',
        importe: this.objetivo() > 0 ? decimal(this.objetivo()) : '',
        referencia: '',
      },
    ]);
    this.recibido.set(this.objetivo() > 0 ? decimal(this.objetivo()) : '');
  }
  protected editarPago(indice: number, campo: keyof FilaPago, valor: string): void {
    const anterior = this.efectivo();
    this.filasPago.update((lista) =>
      lista.map((p, i) => (i === indice ? ({ ...p, [campo]: valor } as FilaPago) : p)),
    );
    if (centimos(this.recibido()) === anterior) this.recibido.set(decimal(this.efectivo()));
  }
  protected agregarMetodo(): void {
    const metodo = this.metodos.find((m) => !this.filasPago().some((p) => p.metodo === m));
    if (metodo)
      this.filasPago.update((p) => [
        ...p,
        {
          metodo,
          importe:
            this.objetivo() > this.asignado() ? decimal(this.objetivo() - this.asignado()) : '',
          referencia: '',
        },
      ]);
  }
  protected quitarMetodo(indice: number): void {
    this.filasPago.update((lista) => {
      const restantes = lista.filter((_, i) => i !== indice);
      return restantes.length === 1
        ? [{ ...restantes[0], importe: decimal(this.objetivo()) }]
        : restantes;
    });
    this.recibido.set(decimal(this.efectivo()));
  }
  protected confirmarCobro(): void {
    if (!this.puedeCobrar() || this.cajaApi.procesando() || this.cajaApi.cargando()) return;
    this.error.set('');
    this.cajaApi
      .cobrar({
        cuentaId: this.elegidaId()!,
        importe: this.objetivo(),
        partes: this.filasPago().map((p) => ({ ...p, importe: centimos(p.importe) ?? 0 })),
        recibido: this.efectivo() ? (centimos(this.recibido()) ?? 0) : 0,
        productos:
          this.modo() === 'productos'
            ? Object.entries(this.productos())
                .filter(([, cantidad]) => cantidad > 0)
                .map(([productoId, cantidad]) => ({ productoId, cantidad }))
            : undefined,
        cliente: this.cliente,
        documento: this.documento.trim(),
      })
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: (boleta) => {
          this.boleta.set(boleta);
          this.recienPagada.set(true);
        },
        error: (e) => this.error.set(mensajeDeError(e, 'No se pudo completar el cobro.')),
      });
  }
  protected verBoleta(boleta: BoletaCaja): void {
    this.recienPagada.set(false);
    this.boleta.set(boleta);
  }
  protected cerrarBoleta(): void {
    this.boleta.set(null);
    this.elegir(this.saldo() === 0 ? (this.cajaApi.pendientes()[0]?.id ?? null) : this.elegidaId());
  }
  protected imprimir(boleta: BoletaCaja): void {
    imprimirBoleta(boleta);
  }
  protected irComprobantes(): void {
    this.boleta.set(null);
    void this.router.navigate(['/caja/comprobantes']);
  }
  protected abrirModal(tipo: 'movimiento' | 'cierre' | 'apertura'): void {
    this.error.set('');
    this.importeMovimiento = '';
    this.motivo = '';
    this.contado.set('');
    this.observacion = '';
    this.modal.set(tipo);
  }
  protected guardarCaja(): void {
    if (this.cajaApi.procesando()) return;
    this.error.set('');
    const tipo = this.modal();
    if (!tipo) return;
    try {
      const importe = centimos(
        tipo === 'movimiento'
          ? this.importeMovimiento
          : tipo === 'cierre'
            ? this.contado()
            : this.fondo,
      );
      if (importe === null) throw new Error('Ingresa un importe válido.');
      const operacion: Observable<SesionCaja | void> =
        tipo === 'movimiento'
          ? this.cajaApi.mover(this.tipoMovimiento, importe, this.motivo)
          : tipo === 'cierre'
            ? this.cajaApi.cerrar(importe, this.observacion)
            : this.cajaApi.abrir(importe);
      operacion.pipe(takeUntilDestroyed(this.destruccion)).subscribe({
        next: (resultado) => {
          this.aviso.set(
            tipo === 'movimiento'
              ? 'Movimiento registrado.'
              : tipo === 'cierre'
                ? this.mensajeCierre(resultado as SesionCaja)
                : 'Caja abierta.',
          );
          this.modal.set(null);
        },
        error: (e) => this.error.set(mensajeDeError(e, 'No se pudo registrar la operación.')),
      });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Revisa los datos.');
    }
  }
  private mensajeCierre(cierre: SesionCaja): string {
    const diferencia = cierre.contado! - cierre.esperado!;
    return (
      'Cierre de caja registrado · Contado: ' +
      soles(cierre.contado!) +
      ' · Diferencia: ' +
      (diferencia < 0 ? '− ' : diferencia > 0 ? '+ ' : '') +
      soles(Math.abs(diferencia))
    );
  }
}
function coincide(texto: string, busqueda: string): boolean {
  const normalizar = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  return normalizar(texto).includes(normalizar(busqueda));
}
