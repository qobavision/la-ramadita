package com.laramadita.backend.shared.texto;

import java.text.Normalizer;
import java.util.Locale;

/** Compara textos de buscador sin distinguir mayúsculas ni tildes. */
public final class TextoBusqueda {

	private TextoBusqueda() {
	}

	public static String sinTilde(String valor) {
		if (valor == null) {
			return "";
		}
		String plano = Normalizer.normalize(valor, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
		return plano.toLowerCase(Locale.ROOT).trim();
	}
}
