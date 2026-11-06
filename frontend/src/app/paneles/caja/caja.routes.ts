import { Routes } from '@angular/router';
import { rutasPanel } from '../../core/layout/panel-layout/panel.routes';
import { CajaInicio } from './caja-inicio/caja-inicio';
import { PANEL_CAJA } from './caja.panel';

export const CAJA_ROUTES: Routes = rutasPanel(
  PANEL_CAJA,
  ['CAJA'],
  [
    { path: '', component: CajaInicio, data: { vista: 'control' }, title: 'Mi caja · La Ramadita' },
    {
      path: 'cobros',
      component: CajaInicio,
      data: { vista: 'cobros' },
      title: 'Cobros · La Ramadita',
    },
    {
      path: 'comprobantes',
      component: CajaInicio,
      data: { vista: 'comprobantes' },
      title: 'Comprobantes · La Ramadita',
    },
    {
      path: 'control',
      redirectTo: '',
      pathMatch: 'full',
    },
    { path: 'pagos', redirectTo: 'cobros', pathMatch: 'full' },
    { path: 'division', redirectTo: 'cobros', pathMatch: 'full' },
    { path: 'alertas', redirectTo: 'cobros', pathMatch: 'full' },
  ],
);
