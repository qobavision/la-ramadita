import { ConfiguracionPanel } from '../../core/layout/panel-layout/panel.config';

/** M09/M10: apertura y control, cobros y comprobantes. */
export const PANEL_CAJA: ConfiguracionPanel = {
  nombre: 'Caja',
  eyebrow: 'Cobros y control',
  compacto: true,
  menu: [
    { etiqueta: 'Mi caja', icono: 'historial', ruta: '', disponible: true },
    { etiqueta: 'Cobros', icono: 'caja', ruta: 'cobros', disponible: true },
    { etiqueta: 'Comprobantes', icono: 'ventas', ruta: 'comprobantes', disponible: true },
  ],
};
