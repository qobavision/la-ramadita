import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Cabecera estándar de una página dentro de un panel:
 * rótulo pequeño (eyebrow), título y descripción, con un hueco a la derecha
 * para acciones (`<button acciones>` o cualquier elemento con el atributo `acciones`).
 */
@Component({
  selector: 'app-encabezado-pagina',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="encabezado">
      <div>
        @if (eyebrow()) {
          <span class="eyebrow">{{ eyebrow() }}</span>
        }
        @if (titulo()) {
          <h1>{{ titulo() }}</h1>
        }
        @if (descripcion()) {
          <p>{{ descripcion() }}</p>
        }
      </div>
      <div class="encabezado__acciones">
        <ng-content select="[acciones]" />
      </div>
    </header>
  `,
  styles: `
    .encabezado {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px 24px;
      flex-wrap: wrap;
      margin-bottom: 24px;

      .eyebrow {
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0;
        text-transform: none;
        color: #94a3b8;
      }

      h1 {
        margin: 2px 0 0;
        font-size: 26px;
        font-weight: 800;
        letter-spacing: -0.04em;
        color: #0f172a;
      }

      p {
        margin: 0;
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
      }
    }

    .encabezado__acciones {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
  `,
})
export class EncabezadoPagina {
  readonly titulo = input<string>();
  readonly eyebrow = input<string>();
  readonly descripcion = input<string>();
}
