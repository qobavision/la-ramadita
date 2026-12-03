import { TestBed } from '@angular/core/testing';
import { SonidoCocina } from './sonido-cocina';

class ContextoAudioPrueba {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  onstatechange: (() => void) | null = null;
  resume = vi.fn(async () => { this.state = 'running'; });
  close = vi.fn(async () => { this.state = 'closed'; });
  createOscillator = vi.fn(() => ({
    type: '', frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null,
  }));
  createGain = vi.fn(() => ({
    gain: {
      setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(), disconnect: vi.fn(),
  }));
}

describe('Sonido de cocina', () => {
  let contexto: ContextoAudioPrueba;

  beforeEach(() => {
    contexto = new ContextoAudioPrueba();
    vi.stubGlobal('AudioContext', class { constructor() { return contexto; } });
    TestBed.configureTestingModule({ providers: [SonidoCocina] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('espera la activación, reproduce dos tonos y evita superponer ráfagas', async () => {
    const sonido = TestBed.inject(SonidoCocina);
    sonido.avisar();
    expect(contexto.createOscillator).not.toHaveBeenCalled();
    await sonido.alternar();
    expect(contexto.resume).toHaveBeenCalledTimes(1);
    expect(sonido.activo()).toBe(true);
    expect(contexto.createOscillator).toHaveBeenCalledTimes(2);
    sonido.avisar();
    expect(contexto.createOscillator).toHaveBeenCalledTimes(2);
    contexto.currentTime = 1;
    sonido.avisar();
    expect(contexto.createOscillator).toHaveBeenCalledTimes(4);
    for (const resultado of contexto.createOscillator.mock.results) {
      expect(resultado.value.stop).toHaveBeenCalledTimes(1);
    }
  });

  it('permite silenciar y volver a activar sin crear otro contexto', async () => {
    const sonido = TestBed.inject(SonidoCocina);
    await sonido.alternar();
    await sonido.alternar();
    contexto.currentTime = 1;
    sonido.avisar();
    expect(sonido.activo()).toBe(false);
    expect(contexto.createOscillator).toHaveBeenCalledTimes(2);
    await sonido.alternar();
    expect(sonido.activo()).toBe(true);
    expect(contexto.createOscillator).toHaveBeenCalledTimes(4);
  });

  it('deja reintentar si el navegador bloquea el audio, sin propagar el error', async () => {
    contexto.resume.mockRejectedValueOnce(new Error('Audio bloqueado'));
    const sonido = TestBed.inject(SonidoCocina);
    await sonido.alternar();
    expect(sonido.activo()).toBe(false);
    expect(sonido.activando()).toBe(false);
    await sonido.alternar();
    expect(sonido.activo()).toBe(true);
    contexto.state = 'suspended';
    contexto.onstatechange?.();
    expect(sonido.activo()).toBe(false);
  });

  it('cierra el audio al salir del tablero', async () => {
    const sonido = TestBed.inject(SonidoCocina);
    await sonido.alternar();
    TestBed.resetTestingModule();
    expect(contexto.close).toHaveBeenCalledTimes(1);
    expect(contexto.onstatechange).toBeNull();
    expect(sonido.activo()).toBe(false);
  });

  it('mantiene operativo el panel en navegadores sin Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const sonido = TestBed.inject(SonidoCocina);
    expect(sonido.disponible).toBe(false);
    await sonido.alternar();
    sonido.avisar();
    expect(sonido.activo()).toBe(false);
  });
});
