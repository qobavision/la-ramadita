import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** Audio local del tablero: no descarga archivos ni depende de Internet. */
@Injectable()
export class SonidoCocina {
  readonly disponible = typeof globalThis.AudioContext === 'function';
  readonly activo = signal(false);
  readonly activando = signal(false);
  private contexto?: AudioContext;
  private destruido = false;
  private fin = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destruido = true;
      this.activo.set(false);
      if (this.contexto) {
        this.contexto.onstatechange = null;
        void this.contexto.close().catch(() => undefined);
      }
    });
  }

  /** Debe llamarse desde un clic para respetar la política de audio del navegador. */
  async alternar(): Promise<void> {
    if (this.activando() || !this.disponible || this.destruido) return;
    if (this.activo()) {
      this.activo.set(false);
      return;
    }
    this.activando.set(true);
    try {
      this.contexto ??= new AudioContext();
      const contexto = this.contexto;
      contexto.onstatechange = () => {
        if (contexto.state !== 'running') this.activo.set(false);
      };
      if (contexto.state !== 'running') await contexto.resume();
      if (this.destruido) return;
      this.activo.set(contexto.state === 'running');
      this.avisar(); // Permite comprobar el volumen al activarlo.
    } catch {
      this.activo.set(false);
    } finally {
      this.activando.set(false);
    }
  }

  avisar(): void {
    const contexto = this.contexto;
    if (!this.activo() || contexto?.state !== 'running') return;
    const inicio = contexto.currentTime;
    if (inicio < this.fin) return; // Agrupa las ráfagas sin superponer tonos.
    try {
      [880, 1174.66].forEach((frecuencia, indice) => {
        const desde = inicio + indice * 0.28;
        const oscilador = contexto.createOscillator();
        const volumen = contexto.createGain();
        oscilador.type = 'sine';
        oscilador.frequency.setValueAtTime(frecuencia, desde);
        volumen.gain.setValueAtTime(0, desde);
        volumen.gain.linearRampToValueAtTime(0.18, desde + 0.01);
        volumen.gain.exponentialRampToValueAtTime(0.0001, desde + 0.24);
        oscilador.connect(volumen);
        volumen.connect(contexto.destination);
        oscilador.onended = () => {
          oscilador.disconnect();
          volumen.disconnect();
        };
        oscilador.start(desde);
        oscilador.stop(desde + 0.25);
      });
      this.fin = inicio + 0.55;
    } catch {
      this.activo.set(false);
    }
  }
}
