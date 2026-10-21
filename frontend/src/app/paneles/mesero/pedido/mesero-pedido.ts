import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icono } from '../../../shared/ui/icono/icono';
import {
  CATEGORIAS,
  ENTRADAS_CRIOLLO,
  ETIQUETA_CATEGORIA,
  PRECIO_EJECUTIVO,
  SIN_ENTRADA_CRIOLLO,
  esSinEntrada,
  platosDe,
  precioCriollo,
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
  totalDe,
} from '../datos/mesero.models';
import { MeseroSalon } from '../datos/mesero.salon';

type Hoja = 'ticket' | 'nota' | 'cuenta' | 'cliente' | null;

@Component({
  selector: 'app-mesero-pedido',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Icono, RouterLink],
  templateUrl: './mesero-pedido.html',
})
export class MeseroPedido {
  private readonly salon = inject(MeseroSalon);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly categorias = CATEGORIAS;
  protected readonly formatoSoles = formatoSoles;
  protected readonly etiquetaLinea = etiquetaEstadoLinea;
  protected readonly aviso = this.salon.aviso;

  protected readonly atencionId = signal<string | null>(null);
  protected readonly categoria = signal<CategoriaMesero>('criollo');
  protected readonly busqueda = signal('');
  protected readonly entrada = signal<PlatoCarta | null>(null);
  protected readonly hoja = signal<Hoja>(null);
  protected readonly lineaNota = signal<LineaPedido | null>(null);
  protected readonly nota = signal('');
  protected readonly confirmarAnular = signal<LineaPedido | null>(null);
  protected readonly nombreCliente = signal('');

  constructor() {
    this.ruta.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const llevarId = params.get('id');
      if (llevarId) {
        const atencion = this.salon.atencionDe(llevarId);
        if (!atencion) {
          void this.router.navigateByUrl('/mesero/llevar');
          return;
        }
        this.atencionId.set(atencion.id);
        this.categoria.set('criollo');
        this.entrada.set(null);
        this.hoja.set(null);
        return;
      }
      const piso = Number(params.get('piso')) === 2 ? 2 : 1;
      const numero = Number(params.get('numero'));
      if (!Number.isInteger(numero) || numero < 1) {
        void this.router.navigateByUrl('/mesero');
        return;
      }
      const atencion = this.salon.abrirMesa(piso, numero);
      this.atencionId.set(atencion.id);
      this.categoria.set('criollo');
      this.entrada.set(null);
      this.hoja.set(null);
    });
  }

  protected readonly atencion = computed(() => this.salon.atencionDe(this.atencionId()));
  protected readonly lineas = computed(() => {
    const id = this.atencionId();
    return id ? this.salon.lineasDe(id) : [];
  });
  protected readonly activas = computed(() => this.lineas().filter((l) => l.estado !== 'ANULADO'));
  protected readonly total = computed(() => totalDe(this.lineas()));
  protected readonly porEnviar = computed(() => pendientesDeEnvio(this.lineas()));
  protected readonly grupos = computed(() => {
    const id = this.atencionId();
    return id ? this.salon.resumenDe(id) : [];
  });
  protected readonly comensales = computed(() => {
    const n = this.atencion()?.comensales ?? 1;
    return Array.from({ length: n }, (_, i) => i + 1);
  });

  protected readonly platos = computed(() => {
    const q = this.busqueda();
    if (this.categoria() === 'criollo' && !this.entrada()) {
      return ENTRADAS_CRIOLLO.filter((p) => coincidePlato(p, q));
    }
    return platosDe(this.categoria()).filter((p) => coincidePlato(p, q));
  });

  protected readonly eligiendoEntrada = computed(
    () => this.categoria() === 'criollo' && this.entrada() === null,
  );

  protected readonly tituloLista = computed(() => {
    if (this.categoria() === 'criollo' && this.entrada()) {
      return 'Segundos';
    }
    switch (this.categoria()) {
      case 'criollo':
        return 'Entrada';
      case 'ejecutivo':
        return 'Menú ejecutivo';
      case 'marino':
        return 'Platos marinos';
      case 'bebidas':
        return 'Bebidas';
    }
  });

  protected volver(): string {
    return this.atencion()?.paraLlevar ? '/mesero/llevar' : '/mesero';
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
    if (id) {
      this.salon.elegirComensal(id, n);
    }
  }

  protected otraPersona(): void {
    const id = this.atencionId();
    if (id) {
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
    if (!id || !this.salon.nombrarLlevar(id, this.nombreCliente())) {
      return;
    }
    this.confirmarEnvio();
  }

  private confirmarEnvio(): void {
    const id = this.atencionId();
    if (!id) {
      return;
    }
    const enviados = this.salon.enviarACocina(id);
    this.hoja.set(null);
    if (enviados > 0) {
      void this.router.navigateByUrl(this.volver());
    }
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

  protected cicloPersona(linea: LineaPedido, atencion: AtencionSalon): void {
    const siguiente = linea.comensal >= atencion.comensales ? 1 : linea.comensal + 1;
    this.salon.asignarComensal(linea.id, siguiente);
  }

  protected pedirAnular(linea: LineaPedido): void {
    if (linea.estado === 'PREPARADO') {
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
    if (this.categoria() === 'criollo') {
      const conEntrada = !this.entrada() || !esSinEntrada(this.entrada()!);
      return `Menú ${formatoSoles(precioCriollo(conEntrada))}`;
    }
    if (this.categoria() === 'ejecutivo') {
      return `Menú ${formatoSoles(PRECIO_EJECUTIVO)}`;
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
