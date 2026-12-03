import { ConfiguracionPanel } from '../../core/layout/panel-layout/panel.config';

/** M08: un solo acceso para la operación frecuente de Cocina. */
export const PANEL_COCINA: ConfiguracionPanel = {
  nombre: 'Cocina',
  eyebrow: 'Monitor de pedidos',
  compacto: true,
  menu: [{ etiqueta: 'Cocina', icono: 'cocina', ruta: '', disponible: true }],
};
