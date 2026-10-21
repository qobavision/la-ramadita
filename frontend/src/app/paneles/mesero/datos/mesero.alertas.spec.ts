import { TestBed } from '@angular/core/testing';
import { MeseroAlertas } from './mesero.alertas';

describe('MeseroAlertas', () => {
  it('el globo se oculta sin marcar leída', () => {
    TestBed.configureTestingModule({});
    const alertas = TestBed.inject(MeseroAlertas);

    expect(alertas.globo()?.id).toBe('a1');
    expect(alertas.sinLeer()).toBe(3);

    alertas.ocultarGlobo('a1');
    expect(alertas.globo()?.id).toBe('a2');
    expect(alertas.sinLeer()).toBe(3);

    alertas.marcarLeida('a2');
    expect(alertas.globo()?.id).toBe('a3');
    expect(alertas.sinLeer()).toBe(2);
  });
});
