import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icono } from '../icono/icono';

/** Número de página o un hueco entre números lejanos. */
export type MarcaPagina = number | '…';

/**
 * Cuántas filas entran sin obligar a recorrer toda la lista.
 * En el celular el tope es fijo: las tarjetas son altas.
 * En tablet y desktop se calcula con el alto de la ventana.
 */
export function tamanoPaginaDe(ancho: number, alto: number): number {
  if (ancho < 768) {
    return 8;
  }
  const fila = 52;
  const ocupado = 360;
  const cupo = Math.floor((alto - ocupado) / fila);
  const tope = ancho < 1200 ? 10 : 14;
  return Math.min(tope, Math.max(6, cupo));
}

export function paginaValida(pagina: number, total: number, tamano: number): number {
  const paginas = Math.max(1, Math.ceil(total / Math.max(1, tamano)));
  return Math.min(Math.max(1, pagina), paginas);
}

export function recortePagina<T>(items: readonly T[], pagina: number, tamano: number): T[] {
  const actual = paginaValida(pagina, items.length, tamano);
  const inicio = (actual - 1) * tamano;
  return items.slice(inicio, inicio + tamano);
}

/** Ventana corta de números: 1 … 4 5 6 … 12. */
export function marcasDePagina(pagina: number, paginas: number): MarcaPagina[] {
  if (paginas <= 7) {
    return Array.from({ length: paginas }, (_, i) => i + 1);
  }
  const cercanos = [1, paginas, pagina - 1, pagina, pagina + 1].filter((n) => n >= 1 && n <= paginas);
  const unicos = [...new Set(cercanos)].sort((a, b) => a - b);
  const marcas: MarcaPagina[] = [];
  for (let i = 0; i < unicos.length; i++) {
    const numero = unicos[i];
    if (i > 0 && numero - unicos[i - 1] > 1) {
      marcas.push('…');
    }
    marcas.push(numero);
  }
  return marcas;
}

/**
 * Control de páginas bajo una lista. No se muestra si todo cabe en una página.
 */
@Component({
  selector: 'app-paginacion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  template: `
    @if (paginas() > 1) {
      <nav class="lr-paginacion" aria-label="Páginas">
        <p>{{ desde() }}–{{ hasta() }} de {{ total() }}</p>
        <div class="lr-paginacion__controles">
          <button type="button" class="paso" [disabled]="pagina() <= 1" (click)="elegir(pagina() - 1)">
            <app-icono class="atras" nombre="flecha" [tamano]="14" />
            Anterior
          </button>
          <span class="lr-paginacion__numeros">
            @for (marca of marcas(); track $index) {
              @if (marca === '…') {
                <span class="puntos" aria-hidden="true">…</span>
              } @else {
                <button
                  type="button"
                  class="num"
                  [attr.aria-current]="marca === pagina() ? 'page' : null"
                  [attr.aria-label]="'Página ' + marca"
                  (click)="elegir(marca)"
                >
                  {{ marca }}
                </button>
              }
            }
          </span>
          <span class="lr-paginacion__corta">{{ pagina() }} de {{ paginas() }}</span>
          <button type="button" class="paso" [disabled]="pagina() >= paginas()" (click)="elegir(pagina() + 1)">
            Siguiente
            <app-icono nombre="flecha" [tamano]="14" />
          </button>
        </div>
      </nav>
    }
  `,
  styles: `
    .lr-paginacion {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      flex-wrap: wrap;
      margin-top: 14px;
      background: transparent;
      color: #64748b;
      font-size: 12px;
      font-weight: 650;
    }

    p {
      margin: 0;
    }

    .lr-paginacion__controles,
    .lr-paginacion__numeros {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .lr-paginacion__corta {
      display: none;
      min-width: 52px;
      color: #334155;
      font-weight: 700;
      text-align: center;
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 32px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: #64748b;
      font-size: 12px;
      font-weight: 700;

      &:disabled {
        opacity: 0.35;
      }
    }

    .paso {
      padding: 0 10px;
      background: #fff;
      color: #64748b;
      box-shadow: inset 0 0 0 1px #e7e0d4;
    }

    .num {
      min-width: 32px;
      padding: 0 8px;
      background: #fff;
      font-size: 13px;
      box-shadow: inset 0 0 0 1px #e7e0d4;

      &[aria-current='page'] {
        background: #faf7f2;
        color: #0f172a;
      }
    }

    .puntos {
      width: 20px;
      color: #94a3b8;
      text-align: center;
    }

    .atras {
      transform: rotate(180deg);
    }

    @media (max-width: 767.98px) {
      .lr-paginacion__numeros {
        display: none;
      }

      .lr-paginacion__corta {
        display: inline;
      }
    }
  `,
})
export class Paginacion {
  readonly pagina = input(1);
  readonly total = input(0);
  readonly tamano = input(8);
  readonly paginaChange = output<number>();

  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / Math.max(1, this.tamano()))));
  protected readonly marcas = computed(() => marcasDePagina(this.pagina(), this.paginas()));
  protected readonly desde = computed(() => (this.total() === 0 ? 0 : (this.pagina() - 1) * this.tamano() + 1));
  protected readonly hasta = computed(() => Math.min(this.pagina() * this.tamano(), this.total()));

  protected elegir(pagina: number): void {
    const destino = paginaValida(pagina, this.total(), this.tamano());
    if (destino !== this.pagina()) {
      this.paginaChange.emit(destino);
    }
  }
}
