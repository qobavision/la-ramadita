import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, ReplaySubject, of, switchMap, take } from 'rxjs';
import { Icono } from '../../../shared/ui/icono/icono';
import { FotoProducto } from '../../../shared/ui/foto-producto/foto-producto';
import {
  ETIQUETA_CATEGORIA,
  SIN_ENTRADA_CRIOLLO,
  categoriasDe,
  entradasCriollo,
  esSinEntrada,
  platosDe,
  precioMenuCriollo,
  precioMenuEjecutivo,
} from '../datos/mesero.carta';
import {
  AtencionSalon,
  CategoriaMesero,
  LineaPedido,
  PlatoCarta,
  coincidePlato,
  etiquetaEstadoLinea,
  formatoSoles,
  pendientesDeEnvio,
  puedeAnularLinea,
  totalDe,
} from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';

type Hoja = 'ticket' | 'nota' | 'cuenta' | 'cliente' | null;

@Component({
  selector: 'app-mesero-pedido',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icono, RouterLink, FotoProducto],
  templateUrl: './mesero-pedido.html',
})
export class MeseroPedido {
  private readonly salon = inject(MeseroSalon);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apertura = new ReplaySubject<AtencionSalon | null>(1);
  protected readonly formatoSoles = formatoSoles;
  protected readonly etiquetaLinea = etiquetaEstadoLinea;
  protected readonly puedeAnular = puedeAnularLinea;
  protected readonly aviso = this.salon.aviso;
  protected readonly guardando = this.salon.guardando;
  protected readonly enviando = this.salon.enviando;

  protected readonly atencionId = signal<number | null>(null);
  protected readonly categoria = signal<CategoriaMesero>('criollo');
  protected readonly busqueda = signal('');
  protected readonly entrada = signal<PlatoCarta | null>(null);
  protected readonly hoja = signal<Hoja>(null);
  protected readonly lineaNota = signal<LineaPedido | null>(null);
  protected readonly nota = signal('');
  protected readonly confirmarAnular = signal<LineaPedido | null>(null);
  protected readonly nombreCliente = signal('');

  constructor() {
    this.ruta.paramMap
      .pipe(
        takeUntilDestroyed(),
        switchMap((params) => {
          const llevarId = params.get('id');
          if (llevarId) {
            return this.salon.abrirAtencion(Number(llevarId));
          }
          const mesaId = Number(params.get('mesaId'));
          return this.salon.abrirMesa(mesaId);
        }),
      )
      .subscribe({
        next: (atencion) => {
          this.atencionId.set(atencion.id);
          this.apertura.next(atencion);
          this.categoria.set(this.categorias()[0]?.id ?? 'criollo');
          this.entrada.set(null);
          this.hoja.set(null);
        },
        error: () => {
          this.apertura.next(null);
          void this.router.navigateByUrl(this.volver());
        },
      });
  }

  protected readonly categorias = computed(() => categoriasDe(this.salon.carta()));
  protected readonly atencion = computed(() => this.salon.atencionDe(this.atencionId()));
  protected readonly lineas = computed(() => {
    const id = this.atencionId();
    return id != null ? this.salon.lineasDe(id) : [];
  });
  protected readonly activas = computed(() => this.lineas().filter((l) => l.estado !== 'ANULADO'));
  protected readonly total = computed(() => totalDe(this.lineas()));
  protected readonly porEnviar = computed(() => pendientesDeEnvio(this.lineas()));
  protected readonly grupos = computed(() => {
    const id = this.atencionId();
    return id != null ? this.salon.resumenDe(id) : [];
  });
  protected readonly comensales = computed(() => {
    const n = this.atencion()?.comensales ?? 1;
    return Array.from({ length: n }, (_, i) => i + 1);
  });

  protected readonly platos = computed(() => {
    const q = this.busqueda();
    const carta = this.salon.carta();
    if (this.categoria() === 'criollo' && !this.entrada()) {
      return entradasCriollo(carta).filter((p) => coincidePlato(p, q));
    }
    return platosDe(carta, this.categoria()).filter((p) => coincidePlato(p, q));
  });

  protected readonly eligiendoEntrada = computed(
    () => this.categoria() === 'criollo' && this.entrada() === null,
  );

  protected readonly tituloLista = computed(() => {
    if (this.categoria() === 'criollo' && this.entrada()) {
      return 'Segundos';
    }
    if (this.categoria() === 'criollo') {
      return 'Entrada';
    }
    return ETIQUETA_CATEGORIA[this.categoria()];
  });

  protected volver(): string {
    const origenPedidos = this.ruta.snapshot.queryParamMap.get('origen') === 'pedidos';
    const paraLlevar = this.ruta.snapshot.paramMap.has('id');
    return origenPedidos || paraLlevar ? '/mesero/llevar' : '/mesero';
  }

  /** Espera la apertura y comprueba la salida sin consumo de mesa o para llevar. */
  salirDeMesa(): Observable<boolean> {
    return this.apertura.pipe(
      take(1),
      switchMap((atencion) => (atencion ? this.salon.salirDeMesa(atencion.id) : of(true))),
    );
  }

  protected elegirCategoria(id: CategoriaMesero): void {
    this.categoria.set(id);
    this.entrada.set(null);
    this.busqueda.set('');
  }

  protected buscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  protected tocar(plato: PlatoCarta): void {
    const atencion = this.atencion();
    if (!atencion) {
      return;
    }
    if (plato.agotado) {
      this.salon.agregarPlato(atencion.id, plato, '');
      return;
    }
    if (this.categoria() === 'criollo' && !this.entrada()) {
      this.entrada.set(plato);
      this.busqueda.set('');
      return;
    }
    if (this.categoria() === 'criollo' && this.entrada()) {
      this.salon.agregarCriollo(atencion.id, plato, this.entrada()!);
      this.entrada.set(null);
      this.busqueda.set('');
      return;
    }
    this.salon.agregarPlato(atencion.id, plato, ETIQUETA_CATEGORIA[this.categoria()]);
  }

  protected elegirSinEntrada(): void {
    this.entrada.set(SIN_ENTRADA_CRIOLLO);
    this.busqueda.set('');
  }

  protected cancelarEntrada(): void {
    this.entrada.set(null);
  }

  protected elegirPersona(n: number): void {
    const id = this.atencionId();
    if (id != null) {
      this.salon.elegirComensal(id, n);
    }
  }

  protected otraPersona(): void {
    const id = this.atencionId();
    if (id != null) {
      this.salon.agregarComensal(id);
    }
  }

  protected enviar(): void {
    const atencion = this.atencion();
    if (!atencion) {
      return;
    }
    if (atencion.paraLlevar && !atencion.cliente.trim()) {
      this.nombreCliente.set('');
      this.hoja.set('cliente');
      return;
    }
    this.confirmarEnvio();
  }

  protected guardarClienteYEnviar(): void {
    const id = this.atencionId();
    if (id == null) {
      return;
    }
    this.salon.nombrarLlevar(id, this.nombreCliente()).subscribe((ok) => {
      if (ok) {
        this.confirmarEnvio();
      }
    });
  }

  private confirmarEnvio(): void {
    const id = this.atencionId();
    if (id == null) {
      return;
    }
    this.salon.enviarACocina(id).subscribe((enviados) => {
      this.hoja.set(null);
      if (enviados > 0) {
        void this.router.navigateByUrl(this.volver());
      }
    });
  }

  protected abrirTicket(): void {
    this.hoja.set('ticket');
  }

  protected abrirCuenta(): void {
    this.hoja.set('cuenta');
  }

  protected cerrarHoja(): void {
    if (this.hoja() === 'cliente') {
      this.hoja.set(null);
      return;
    }
    if (this.hoja() === 'nota' || this.hoja() === 'cuenta') {
      this.lineaNota.set(null);
      this.hoja.set('ticket');
      return;
    }
    this.hoja.set(null);
    this.lineaNota.set(null);
    this.confirmarAnular.set(null);
  }

  protected abrirNota(linea: LineaPedido): void {
    if (linea.estado !== 'BORRADOR') {
      return;
    }
    this.lineaNota.set(linea);
    this.nota.set(linea.observacion);
    this.hoja.set('nota');
  }

  protected guardarNota(): void {
    const linea = this.lineaNota();
    if (linea) {
      this.salon.guardarNota(linea.id, this.nota());
    }
    this.lineaNota.set(null);
    this.hoja.set('ticket');
  }

  protected cambiarCantidad(linea: LineaPedido, delta: number): void {
    this.salon.cambiarCantidad(linea.id, delta);
  }

  protected cicloPersona(linea: LineaPedido, atencion: AtencionSalon): void {
    if (linea.estado !== 'BORRADOR') {
      return;
    }
    const siguiente = linea.comensal >= atencion.comensales ? 1 : linea.comensal + 1;
    this.salon.asignarComensal(linea.id, siguiente);
  }

  protected pedirAnular(linea: LineaPedido): void {
    if (linea.estado === 'PREPARADO' && !linea.bebida) {
      this.salon.avisar('El plato ya está preparado; requiere autorización de supervisión');
      return;
    }
    if (linea.estado !== 'BORRADOR' && puedeAnularLinea(linea)) {
      this.confirmarAnular.set(linea);
      return;
    }
    this.salon.anular(linea.id);
  }

  protected confirmarAnulacion(): void {
    const linea = this.confirmarAnular();
    if (linea) {
      this.salon.anular(linea.id);
    }
    this.confirmarAnular.set(null);
  }

  protected readonly precioMenu = computed(() => {
    const carta = this.salon.carta();
    if (this.categoria() === 'criollo') {
      const conEntrada = !this.entrada() || !esSinEntrada(this.entrada()!);
      const precio = precioMenuCriollo(carta);
      return precio > 0 ? formatoSoles(precio) : null;
    }
    if (this.categoria() === 'ejecutivo') {
      const precio = precioMenuEjecutivo(carta);
      return precio > 0 ? formatoSoles(precio) : null;
    }
    return null;
  });

  protected precioVisible(plato: PlatoCarta): string | null {
    if (this.precioMenu()) {
      return null;
    }
    return formatoSoles(plato.precio);
  }

  protected readonly catalogoVacio = computed(() => this.platos().length === 0);
}
