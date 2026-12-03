package com.laramadita.backend.seguridad.mfa;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

@Component
public class Totp {
    private static final String ALFABETO="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private final SecureRandom azar=new SecureRandom();
    public String secreto() { byte[] bytes=new byte[20];azar.nextBytes(bytes);return base32(bytes); }
    public String recuperacion() { byte[] b=new byte[10];azar.nextBytes(b);String s=base32(b);return s.substring(0,4)+"-"+s.substring(4,8)+"-"+s.substring(8,12)+"-"+s.substring(12); }
    public long verificar(String secreto,String codigo,long paso,long ultimo) {
        if(codigo==null||!codigo.matches("[0-9]{6}")) return -1;
        for(long candidato=paso-1;candidato<=paso+1;candidato++) {
            if(candidato<0||candidato<=ultimo) continue;
            if(MessageDigest.isEqual(codigo.getBytes(StandardCharsets.US_ASCII),codigo(secreto,candidato).getBytes(StandardCharsets.US_ASCII))) return candidato;
        }
        return -1;
    }
    public String codigo(String secreto,long paso) {
        try {
            Mac mac=Mac.getInstance("HmacSHA1");mac.init(new SecretKeySpec(decodificar(secreto),"HmacSHA1"));
            byte[] h=mac.doFinal(ByteBuffer.allocate(8).putLong(paso).array());int offset=h[h.length-1]&15;
            int numero=((h[offset]&127)<<24)|((h[offset+1]&255)<<16)|((h[offset+2]&255)<<8)|(h[offset+3]&255);
            return String.format(Locale.ROOT,"%06d",numero%1_000_000);
        } catch(GeneralSecurityException e) { throw new IllegalStateException("No se pudo verificar el segundo factor."); }
    }
    static String base32(byte[] datos) {
        StringBuilder s=new StringBuilder();int bits=0,valor=0;
        for(byte b:datos) { valor=(valor<<8)|(b&255);bits+=8;while(bits>=5){bits-=5;s.append(ALFABETO.charAt((valor>>bits)&31));} }
        if(bits>0)s.append(ALFABETO.charAt((valor<<(5-bits))&31));return s.toString();
    }
    static byte[] decodificar(String s) {
        java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();int bits=0,valor=0;
        for(char c:s.toCharArray()) { int v=ALFABETO.indexOf(c);if(v<0)throw new IllegalArgumentException("Secreto TOTP inválido.");valor=(valor<<5)|v;bits+=5;if(bits>=8){bits-=8;bytes.write((valor>>bits)&255);} }
        return bytes.toByteArray();
    }
}

