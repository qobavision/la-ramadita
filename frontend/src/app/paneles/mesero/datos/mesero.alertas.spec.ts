import { TestBed } from '@angular/core/testing';
import { AlertaMesero, MeseroAlertas } from './mesero.alertas';

describe('MeseroAlertas', () => {
  it('parte sin avisos de ejemplo', () => {
    TestBed.configureTestingModule({});
    const alertas = TestBed.inject(MeseroAlertas);
    expect(alertas.lista()).toEqual([]);
    expect(alertas.globo()).toBeNull();
    expect(alertas.sinLeer()).toBe(0);
  });

  it('el globo se oculta sin marcar leída', () => {
    TestBed.configureTestingModule({});
    const alertas = TestBed.inject(MeseroAlertas);
    alertas.lista.set(avisosDePrueba());

    expect(alertas.globo()?.id).toBe('a1');
    expect(alertas.sinLeer()).toBe(3);

    alertas.ocultarGlobo('a1');
    expect(alertas.globo()?.id).toBe('a2');
    expect(alertas.sinLeer()).toBe(3);

    alertas.marcarLeida('a2');
    expect(alertas.globo()?.id).toBe('a3');
    expect(alertas.sinLeer()).toBe(2);
  });

  it('registra el aviso de preparar cierre', () => {
    TestBed.configureTestingModule({});
    const alertas = TestBed.inject(MeseroAlertas);
    alertas.prepararCierreTurno();
    expect(alertas.globo()?.tipo).toBe('turno');
    expect(alertas.globo()?.titulo).toContain('Preparar cierre');
    expect(alertas.sinLeer()).toBe(1);
  });
});

function avisosDePrueba(): AlertaMesero[] {
  return [
    {
      id: 'a1',
      tipo: 'cocina',
      titulo: 'Uno',
      detalle: 'Mesa 1',
      leida: false,
      creadaEn: 1,
    },
    {
      id: 'a2',
      tipo: 'turno',
      titulo: 'Dos',
      detalle: 'Turno',
      leida: false,
      creadaEn: 2,
    },
    {
      id: 'a3',
      tipo: 'cocina',
      titulo: 'Tres',
      detalle: 'Mesa 2',
      leida: false,
      creadaEn: 3,
    },
  ];
}
