import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { COLORES, DatoGrafico, numero, soles } from './admin-datos';

@Component({
  selector: 'app-grafico-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grafico-admin.html',
  styleUrl: './grafico-admin.scss',
  host: { class: 'ad-chart lr-tarjeta' },
})
export class GraficoAdmin {
  readonly titulo = input.required<string>();
  readonly descripcion = input('');
  readonly datos = input.required<readonly DatoGrafico[]>();
  readonly tipo = input<'barras' | 'dona' | 'horizontal'>('barras');
  readonly monetario = input(true);
  readonly series = input<readonly string[]>([]);
  readonly centro = input('Total');
  readonly nota = input('');
  protected readonly colores = COLORES;
  protected readonly total = computed(() => this.datos().reduce((s, d) => s + d.valor, 0));
  protected readonly vacio = computed(() => this.datos().every((d) => d.valor === 0 && (d.secundario ?? 0) === 0));
  protected readonly maximo = computed(() => Math.max(1, ...this.datos().flatMap((d) => [d.valor, d.secundario ?? 0])));
  protected readonly paso = computed(() => this.datos().some((d) => d.resultado) ? 92 : 38);
  protected readonly anillos = computed(() => {
    let inicio = 0;
    return this.datos().map((d, i) => {
      const proporcion = this.total() ? d.valor / this.total() : 0;
      const arco = { ...d, color: d.color ?? COLORES[i % COLORES.length], porcentaje: proporcion * 100, longitud: proporcion * 427.26, inicio };
      inicio -= arco.longitud;
      return arco;
    });
  });
  protected formato(valor: number): string { return this.monetario() ? soles(valor) : numero(valor); }
  protected compacto(valor: number): string {
    const valorReal = this.monetario() ? valor / 100 : valor;
    return `${this.monetario() ? 'S/ ' : ''}${new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 }).format(valorReal)}`;
  }
  protected descripcionDato(dato: DatoGrafico): string {
    const primero = `${dato.etiqueta}: ${this.series()[0] ?? ''} ${this.formato(dato.valor)}`;
    return dato.secundario == null ? primero : `${primero}; ${this.series()[1] ?? ''} ${this.formato(dato.secundario)}`;
  }
}
