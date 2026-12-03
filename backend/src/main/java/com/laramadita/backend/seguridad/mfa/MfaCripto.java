package com.laramadita.backend.seguridad.mfa;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class MfaCripto {
    private final SecretKeySpec clave;
    private final SecureRandom azar=new SecureRandom();
    public MfaCripto(@Value("${app.security.mfa.encryption-key:}") String configurada) {
        byte[] bytes;
        try { bytes=Base64.getDecoder().decode(configurada); }
        catch(IllegalArgumentException e) { throw new IllegalStateException("Configura MFA_ENCRYPTION_KEY como una clave Base64 de 32 bytes."); }
        if(bytes.length!=32) throw new IllegalStateException("Configura MFA_ENCRYPTION_KEY como una clave Base64 de 32 bytes.");
        clave=new SecretKeySpec(bytes,"AES");
    }
    public String cifrar(String secreto,Integer usuarioId) {
        try {
            byte[] iv=new byte[12];azar.nextBytes(iv);
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE,clave,new GCMParameterSpec(128,iv));c.updateAAD(aad(usuarioId));
            byte[] cifrado=c.doFinal(secreto.getBytes(StandardCharsets.US_ASCII));
            byte[] total=new byte[iv.length+cifrado.length];
            System.arraycopy(iv,0,total,0,iv.length);System.arraycopy(cifrado,0,total,iv.length,cifrado.length);
            return "v1:"+Base64.getEncoder().encodeToString(total);
        } catch(GeneralSecurityException e) { throw new IllegalStateException("No se pudo proteger el segundo factor."); }
    }
    public String descifrar(String valor,Integer usuarioId) {
        try {
            if(valor==null||!valor.startsWith("v1:")) throw new GeneralSecurityException();
            byte[] total=Base64.getDecoder().decode(valor.substring(3));
            if(total.length<29) throw new GeneralSecurityException();
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE,clave,new GCMParameterSpec(128,Arrays.copyOf(total,12)));c.updateAAD(aad(usuarioId));
            return new String(c.doFinal(total,12,total.length-12),StandardCharsets.US_ASCII);
        } catch(GeneralSecurityException|IllegalArgumentException e) { throw new IllegalStateException("No se pudo abrir el segundo factor. Revisa la clave de cifrado del servidor."); }
    }
    private byte[] aad(Integer id) { return ("la-ramadita:mfa:"+id).getBytes(StandardCharsets.US_ASCII); }
    public static String hash(String valor) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(valor.getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    public String aleatorio() { byte[] b=new byte[32];azar.nextBytes(b);return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
}

