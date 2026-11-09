package com.laramadita.backend.seguridad.service;

import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Puente entre la tabla {@code usuarios} y Spring Security.
 *
 * La única autoridad es el rol oficial, expresado como {@code ROLE_ADMINISTRADOR},
 * {@code ROLE_SUPERVISOR}, {@code ROLE_MESERO}, {@code ROLE_COCINA} o
 * {@code ROLE_CAJA}. Un usuario inactivo o archivado se marca como deshabilitado,
 * lo que impide tanto el login como el uso de tokens ya emitidos.
 */
@Service
public class UsuarioDetailsService implements UserDetailsService {

    public static final class CuentaDetalles extends User {
        private final boolean mfaActivo;
        private final int mfaVersion;
        public CuentaDetalles(String username,String hash,String authority,boolean habilitado,boolean mfaActivo,int mfaVersion) {
            super(username,hash,habilitado,true,true,true,List.of(new SimpleGrantedAuthority(authority)));
            this.mfaActivo=mfaActivo;this.mfaVersion=mfaVersion;
        }
        public boolean mfaActivo() { return mfaActivo; }
        public int mfaVersion() { return mfaVersion; }
    }

	private final UsuarioRepository usuarios;

	public UsuarioDetailsService(UsuarioRepository usuarios) {
		this.usuarios = usuarios;
	}

	@Override
	@Transactional(readOnly = true)
	public UserDetails loadUserByUsername(String username) {
		Usuario u = usuarios.findByUsername(Usuario.normalizarUsername(username))
				.orElseThrow(() -> new UsernameNotFoundException("Credenciales inválidas"));
        return new CuentaDetalles(u.getUsername(),u.getPasswordHash(),u.getRol().getNombre().authority(),
            u.puedeIniciarSesion(),u.isMfaActivo(),u.getMfaVersion());
	}
}
