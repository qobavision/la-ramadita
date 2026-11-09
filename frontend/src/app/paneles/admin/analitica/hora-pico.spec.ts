import { ocupacionPorHora } from './hora-pico';
import { Ocupacion } from './admin-datos';
const fecha = '2026-11-09';
const t = (hora: string) => Date.parse(fecha + 'T' + hora + ':00-05:00');
const fila = (mesa: number, inicio: string, fin: string | null): Ocupacion =>
  ({ mesa, unidad: 'restaurante', inicio: t(inicio), fin: fin ? t(fin) : null });
describe('ocupación registrada de mesas', () => {
  it('cuenta simultaneidad durante toda la atención y no suma visitas consecutivas', () => {
    const r = ocupacionPorHora([fila(1,'13:00','14:00'),fila(2,'13:30','14:30'),fila(1,'14:00','15:00')],fecha,fecha,t('23:00'));
    expect(r.maximos[13]).toBe(2); expect(r.maximos[14]).toBe(2);
    expect(r.promedios[13]).toBe(1.5);
  });
  it('no duplica una mesa y recorta atenciones abiertas al instante observado', () => {
    const r = ocupacionPorHora([fila(1,'13:00',null),fila(1,'13:15',null)],fecha,fecha,t('13:30'));
    expect(r.maximos[13]).toBe(1); expect(r.promedios[13]).toBe(1);
    expect(r.maximos[14]).toBe(0);
  });
  it('conserva mesas abiertas desde el día anterior y termina exactamente al cierre', () => {
    const r = ocupacionPorHora([{ ...fila(1,'00:00','01:00'), inicio: t('00:00') - 2 * 3600000 }],fecha,fecha,t('23:00'));
    expect(r.maximos[0]).toBe(1); expect(r.maximos[1]).toBe(0);
  });
});
