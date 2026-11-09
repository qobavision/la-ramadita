import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icono, NombreIcono } from '../../../shared/ui/icono/icono';

export interface KpiAdmin { etiqueta: string; valor: string; icono: NombreIcono; nota: string; cambio?: string; direccion?: 'sube' | 'baja' | 'neutro'; tono?: 'azul' | 'verde' | 'morado' | 'ambar' }

@Component({
  selector: 'app-kpis-admin',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Indicadores del negocio">
      @for (k of indicadores(); track k.etiqueta) {
        <article [class]="'ad-kpi ad-kpi--' + (k.tono ?? 'azul')">
          <div class="ad-kpi__top"><span>{{ k.etiqueta }}</span><app-icono [nombre]="k.icono" [tamano]="17" /></div>
          <strong>{{ k.valor }}</strong>
          <div class="ad-kpi__foot">
            @if (k.cambio) { <b [class]="'ad-kpi__change ad-kpi__change--' + (k.direccion ?? 'neutro')">{{ k.cambio }}</b> }
            <small>{{ k.nota }}</small>
          </div>
        </article>
      }
      <ng-content />
    </section>
  `,
  styles: `
    section { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 16px; margin-bottom: 22px; }
    .ad-kpi { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; min-width: 0; box-shadow: 0 1px 3px #0f172a04; }
    .ad-kpi__top { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #64748b; font-size: 12px; font-weight: 600; }
    app-icono { color: #2563eb; padding: 8px; background: #eff6ff; border-radius: 10px; }
    .ad-kpi--verde app-icono { color: #059669; background: #ecfdf5; } .ad-kpi--morado app-icono { color: #7c3aed; background: #f5f3ff; } .ad-kpi--ambar app-icono { color: #b45309; background: #fffbeb; }
    .ad-kpi > strong { display: block; margin: 12px 0 14px; font-size: clamp(23px,2.2vw,31px); color: #0f172a; font-weight: 800; letter-spacing: -1.1px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .ad-kpi__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 19px; } small { color: #94a3b8; font-size: 10px; }
    .ad-kpi__change { font-size: 10px; border-radius: 5px; padding: 3px 5px; font-weight: 700; background: #f1f5f9; color: #64748b; }
    .ad-kpi__change--sube { background: #ecfdf5; color: #047857; } .ad-kpi__change--baja { background: #fff1f2; color: #be123c; }
    @media(max-width:1100px) { section { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media(max-width:480px) { section { gap:10px; } .ad-kpi { padding:14px; } .ad-kpi__top { font-size:10px; } app-icono { padding:5px; } .ad-kpi > strong { font-size:22px; } }
  `,
})
export class KpisAdmin { readonly indicadores = input.required<readonly KpiAdmin[]>(); }
