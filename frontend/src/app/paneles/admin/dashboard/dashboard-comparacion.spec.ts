import { rangoDe } from '../analitica/admin-datos';
import { mensajeDashboard, referenciaDashboard } from './dashboard-comparacion';

describe('comparación mensual y cambio de año', () => {
  it.each([
    ['2026-11-01', '2026-11-08', '2026-10-01', '2026-10-08'],
    ['2026-01-01', '2026-01-08', '2025-12-01', '2025-12-08'],
  ])('compara %s–%s con los mismos días del mes anterior', (inicio, fin, anteriorInicio, anteriorFin) => {
    const r = referenciaDashboard('mes', rangoDe('rango', inicio, fin));
    expect([r.anteriorInicio, r.anteriorFin]).toEqual([anteriorInicio, anteriorFin]);
  });

  it('respeta el último día de febrero y los años bisiestos', () => {
    expect(referenciaDashboard('mes', rangoDe('rango', '2026-03-01', '2026-03-31')).anteriorFin).toBe('2026-02-28');
    expect(referenciaDashboard('mes', rangoDe('rango', '2024-03-01', '2024-03-29')).anteriorFin).toBe('2024-02-29');
  });

  it('al comparar enero con diciembre muestra los dos años', () => {
    const r = referenciaDashboard('hoy', rangoDe('rango', '2026-01-05', '2026-01-05'));
    const mensaje = mensajeDashboard('hoy', r, true, '2026')!;
    expect(mensaje.actual).toBe('Datos de hoy lunes 5 de enero de 2026');
    expect(mensaje.anterior).toBe('vs. lunes 29 de diciembre de 2025');
  });

  it('la semana conserva los mismos días anteriores y muestra cada año al cruzar enero', () => {
    const r = referenciaDashboard('semana', rangoDe('rango', '2026-01-05', '2026-01-07'));
    expect([r.anteriorInicio, r.anteriorFin]).toEqual(['2025-12-29', '2025-12-31']);
    const mensaje = mensajeDashboard('semana', r, true, '2026')!;
    expect(mensaje.actual).toBe('Datos del 5 al 7 de enero de 2026');
    expect(mensaje.anterior).toBe('vs. 29 al 31 de diciembre de 2025');
  });

  it('dentro del mismo año actual no repite el año', () => {
    const r = referenciaDashboard('mes', rangoDe('rango', '2026-11-01', '2026-11-08'));
    const mensaje = mensajeDashboard('mes', r, true, '2026')!;
    expect(mensaje.actual).toBe('Datos del 1 al 8 de noviembre');
    expect(mensaje.anterior).toBe('vs. 1 al 8 de octubre');
  });

  it('un rango personalizado que cruza de año identifica ambos años y no compara', () => {
    const mensaje = mensajeDashboard('rango', rangoDe('rango', '2025-12-31', '2026-01-02'), false, '2026')!;
    expect(mensaje.actual).toBe('Datos del 31 de diciembre de 2025 al 2 de enero de 2026');
    expect(mensaje.anterior).toBeNull();
  });
});
