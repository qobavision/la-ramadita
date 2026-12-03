/**
 * Contratos compartidos con el backend (módulo M01).
 * Deben mantenerse alineados con los DTOs de `com.laramadita.backend`.
 */

/** Constantes de rol tal como las expone la API (`UsuarioResponse.rol`). */
export type Rol = 'ADMINISTRADOR' | 'SUPERVISOR' | 'MESERO' | 'COCINA' | 'CAJA';

/** Etiqueta para mostrar en pantalla. */
export const ROL_ETIQUETA: Record<Rol, string> = {
  ADMINISTRADOR: 'Administrador',
  SUPERVISOR: 'Supervisor',
  MESERO: 'Mesero',
  COCINA: 'Cocina',
  CAJA: 'Caja',
};

export interface Usuario {
  mfaActivo?: boolean;
  id: number;
  username: string;
  nombre: string;
  apellido: string | null;
  /** Correo personal del empleado vinculado, si existe. */
  empleado?: { correoPersonal?: string | null } | null;
  /** Constante interna, p. ej. `ADMINISTRADOR`. Usar siempre esta en la lógica. */
  rol: Rol;
  /** Valor tal como está en base de datos. Solo para mostrar. */
  rolNombre: string;
  /** Función de este turno (rol permanente o asignación temporal). */
  funcionActual: Rol;
  activo: boolean;
  fechaCreacion: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  codigosRecuperacion?: string[];
  token: string;
  tipo: string;
  expiraEn: string;
  usuario: Usuario;
}

export interface PasoMfa {
  estado: 'CONFIGURAR_2FA' | 'VERIFICAR_2FA';
  desafio: string;
  expiraEn: string;
  qr: string | null;
  claveManual: string | null;
}
