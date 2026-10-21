import { Injectable, computed, signal } from '@angular/core';

export type TipoAlertaMesero = 'cocina' | 'turno';

export interface AlertaMesero {
  id: string;
  tipo: TipoAlertaMesero;
  titulo: string;
  detalle: string;
  leida: boolean;
  creadaEn: number;
  piso?: 1 | 2;
  mesa?: number;
  cliente?: string;
}

/**
 * Aviso inmediato (globo) + bandeja Alertas.
 * Cerrar el globo no marca leída: eso solo pasa al abrirla.
 */
@Injectable({ providedIn: 'root' })
export class MeseroAlertas {
  readonly lista = signal<AlertaMesero[]>([
    {
      id: 'a1',
      tipo: 'cocina',
      titulo: 'Ceviche preparado',
      detalle: 'Mesa 2 · Piso 1',
      leida: false,
      creadaEn: Date.now() - 3 * 60_000,
      piso: 1,
      mesa: 2,
    },
    {
      id: 'a2',
      tipo: 'turno',
      titulo: 'El turno cierra pronto',
      detalle: 'Restaurante termina a las 16:00',
      leida: false,
      creadaEn: Date.now() - 8 * 60_000,
    },
    {
      id: 'a3',
      tipo: 'cocina',
      titulo: 'Lomo saltado preparado',
      detalle: 'Para llevar · Juan Pérez',
      leida: false,
      creadaEn: Date.now() - 2 * 60_000,
      cliente: 'Juan Pérez',
    },
  ]);

  private readonly globoOculto = signal<ReadonlySet<string>>(new Set());

  readonly sinLeer = computed(() => this.lista().filter((a) => !a.leida).length);

  /** Primer aviso sin leer cuyo globo no se deslizó todavía. */
  readonly globo = computed(
    () => this.lista().find((a) => !a.leida && !this.globoOculto().has(a.id)) ?? null,
  );

  ocultarGlobo(id: string): void {
    this.globoOculto.update((ids) => new Set([...ids, id]));
  }

  marcarLeida(id: string): void {
    this.lista.update((lista) => lista.map((a) => (a.id === id ? { ...a, leida: true } : a)));
    this.ocultarGlobo(id);
  }

  marcarTodas(): void {
    this.lista.update((lista) => lista.map((a) => ({ ...a, leida: true })));
    this.globoOculto.set(new Set(this.lista().map((a) => a.id)));
  }
}
