import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-foto-producto',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (src() && fallida() !== src()) {
      <img [src]="src()" [alt]="nombre()" loading="lazy" decoding="async" (error)="fallida.set(src())" />
    } @else { <span role="img" [attr.aria-label]="'Sin foto de ' + nombre()"><app-icono nombre="carta" [tamano]="28" /></span> }
  `,
  styles: `
    :host { display:block; width:100%; height:100%; overflow:hidden; background:#f1f5f9; border-radius:inherit; }
    img { display:block; width:100%; height:100%; object-fit:cover; }
    span { display:flex; width:100%; height:100%; min-height:60px; align-items:center; justify-content:center; color:#94a3b8; }
  `,
})
export class FotoProducto {
  readonly src = input<string>();
  readonly nombre = input('producto');
  protected readonly fallida = signal<string | undefined>(undefined);
}

