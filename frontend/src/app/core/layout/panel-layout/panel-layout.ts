import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, interval } from 'rxjs';
import { Rol, ROL_ETIQUETA } from '../../../auth/auth.models';
import { AuthService } from '../../../auth/auth.service';
import { puedeEntrarAlPanel, rutaPanelDe } from '../../../auth/paneles';
import { MeseroGlobo } from '../../../paneles/mesero/alertas/mesero-globo';
import { MeseroAlertas } from '../../../paneles/mesero/datos/mesero.alertas';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { Icono } from '../../../shared/ui/icono/icono';
import { ConfiguracionPanel, ItemMenu } from './panel.config';

/**
 * Armazón común de todos los paneles por rol: barra lateral con el menú
 * (rail de iconos en tablet, barra inferior en móvil), cabecera con el
 * usuario autenticado, cierre de sesión al pie del menú y un
 * `router-outlet` para las páginas.
 *
 * Se usa como `component` de la ruta raíz de cada panel, que debe aportar
 * `data: { panel: ConfiguracionPanel, rolesPanel: Rol[] }`.
 *
 * Si el usuario no pertenece a los roles del panel (caso del ADMINISTRADOR
 * revisando un panel operativo), la cabecera muestra, al lado de su nombre,
 * un enlace para volver a su propio panel.
 */
@Component({
  selector: 'app-panel-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, MeseroGlobo],
  templateUrl: './panel-layout.html',
  styleUrl: './panel-layout.scss',
})
export class PanelLayout {
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alertasMesero = inject(MeseroAlertas);
  private readonly tiempoReal = inject(PedidosTiempoReal);

  protected readonly config: ConfiguracionPanel = this.ruta.snapshot.data['panel'] ?? {
    nombre: 'Panel',
    eyebrow: '',
    menu: [],
  };

  private readonly rolesPanel: readonly Rol[] = this.ruta.snapshot.data['rolesPanel'] ?? [];
  protected readonly mostrarAvisosOperativos =
    this.rolesPanel.includes('MESERO') ||
    this.rolesPanel.includes('COCINA') ||
    this.rolesPanel.includes('CAJA');

  protected readonly usuario = this.auth.usuario;

  /** El rótulo de la cabecera cambia con la sección cuando la ruta lo indica. */
  protected readonly cabecera = signal(this.leerCabecera());

  constructor() {
    afterNextRender(() => this.cabecera.set(this.leerCabecera()));
    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.cabecera.set(this.leerCabecera()));
    this.auth.recargarUsuario().subscribe({ error: () => undefined });
    interval(20_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.auth.recargarUsuario().subscribe({ error: () => undefined }));
    if (this.mostrarAvisosOperativos) {
      this.tiempoReal.activar();
      this.tiempoReal.cierrePreparado.pipe(takeUntilDestroyed()).subscribe(() => {
        this.alertasMesero.prepararCierreTurno();
      });
    }
  }

  /**
   * Ruta del panel permanente cuando está cubriendo otra función.
   * El administrador entra a los paneles operativos desde Accesos operativos,
   * así que volver lo regresa a esa pestaña.
   */
  protected readonly panelPropio = computed(() => {
    const u = this.usuario();
    if (!u || this.rolesPanel.includes(u.rol)) {
      return null;
    }
    return u.rol === 'ADMINISTRADOR' ? '/admin/accesos' : rutaPanelDe(u.rol);
  });

  /** Panel de la función temporal si no está ya en él. */
  protected readonly panelAsignado = computed(() => {
    const u = this.usuario();
    if (!u) {
      return null;
    }
    const funcion = u.funcionActual;
    if (!funcion || funcion === u.rol || this.rolesPanel.includes(funcion)) {
      return null;
    }
    if (!puedeEntrarAlPanel(u, [funcion])) {
      return null;
    }
    return rutaPanelDe(funcion);
  });

  protected readonly etiquetaFuncion = computed(() => {
    const u = this.usuario();
    return u?.funcionActual && u.funcionActual !== u.rol ? ROL_ETIQUETA[u.funcionActual] : null;
  });

  protected readonly nombreCompleto = computed(() => {
    const u = this.usuario();
    return u ? [u.nombre, u.apellido].filter(Boolean).join(' ') : '';
  });

  protected readonly correo = computed(() => {
    const u = this.usuario();
    return u?.empleado?.correoPersonal || u?.username || '';
  });

  protected readonly rolEtiqueta = computed(() => {
    const u = this.usuario();
    return u ? (ROL_ETIQUETA[u.rol] ?? u.rolNombre) : '';
  });

  protected readonly iniciales = computed(() => {
    const u = this.usuario();
    return u
      ? [u.nombre, u.apellido]
          .filter((p): p is string => !!p)
          .map((p) => p.charAt(0).toUpperCase())
          .join('')
          .slice(0, 2)
      : '';
  });

  /** Nombre del panel actual, p. ej. Panel Mesero. */
  protected readonly tituloPanel = computed(() => {
    const rol = this.rolesPanel[0];
    return rol ? `Panel ${ROL_ETIQUETA[rol] ?? rol}` : `Panel ${this.config.nombre}`;
  });

  /** Día operativo en Lima, p. ej. Lunes 2 de noviembre. */
  protected readonly fechaHoy = computed(() => {
    const texto = new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Lima',
    }).format(new Date());
    return texto.charAt(0).toUpperCase() + texto.slice(1).replace(',', '');
  });

  private leerCabecera(): { rotulo: string; seccion: string } {
    let actual: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let rotulo = this.config.eyebrow;
    let seccion = this.config.nombre;
    while (actual) {
      const datos = actual.data;
      if (typeof datos['rotulo'] === 'string') {
        rotulo = datos['rotulo'];
      }
      if (typeof datos['seccion'] === 'string') {
        seccion = datos['seccion'];
      }
      actual = actual.firstChild;
    }
    return { rotulo, seccion };
  }

  protected avisoDe(item: ItemMenu): number {
    return item.ruta === 'alertas' ? this.alertasMesero.sinLeer() : 0;
  }

  protected cerrarSesion(): void {
    this.auth.logout();
  }
}
