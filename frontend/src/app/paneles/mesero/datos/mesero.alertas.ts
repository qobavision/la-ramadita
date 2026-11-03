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
  /** Vacío hasta que cocina (M08) publique avisos reales. */
  readonly lista = signal<AlertaMesero[]>([]);

  private readonly globoOculto = signal<ReadonlySet<string>>(new Set());

  readonly sinLeer = computed(() => this.lista().filter((a) => !a.leida).length);

  /** Primer aviso sin leer cuyo globo no se deslizó todavía. */
  readonly globo = computed(
    () => this.lista().find((a) => !a.leida && !this.globoOculto().has(a.id)) ?? null,
  );

  ocultarGlobo(id: string): void {
    this.globoOculto.update((ids) => new Set([...ids, id]));
  }

  platoListo(detalleId: string, nombre: string, etiqueta: string, cliente?: string): void {
    const id = `cocina-${detalleId}`;
    if (this.lista().some((a) => a.id === id)) return;
    this.lista.update((lista) => [{ id, tipo: 'cocina', titulo: `${etiqueta}: plato listo`,
      detalle: nombre, cliente: cliente || undefined, leida: false, creadaEn: Date.now() }, ...lista]);
  }

  prepararCierreTurno(): void {
    const id = 'turno-en-cierre';
    this.globoOculto.update((ids) => {
      const siguiente = new Set(ids);
      siguiente.delete(id);
      return siguiente;
    });
    this.lista.update((lista) => [
      {
        id,
        tipo: 'turno',
        titulo: 'Preparar cierre de turno',
        detalle: 'Terminen pedidos pendientes y cuentas por cobrar. El supervisor va a finalizar el turno.',
        leida: false,
        creadaEn: Date.now(),
      },
      ...lista.filter((a) => a.id !== id),
    ]);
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
