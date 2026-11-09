package com.laramadita.backend.seguridad.mfa;
import java.time.Clock;
import java.util.*;
import org.springframework.stereotype.Component;

/** Límites locales acotados; los fallos del segundo factor además persisten en SQL. */
@Component
public class LimitesLogin {
    private record Ventana(long inicio,int cantidad) {}
    private final Map<String,Ventana> ips=new HashMap<>(),cuentas=new HashMap<>();
    private final Clock reloj;
    public LimitesLogin(Clock reloj) { this.reloj=reloj; }
    public synchronized void solicitud(String ip) { incrementar(ips,ip,60_000,60); }
    public synchronized void comprobarCuenta(String nombre) {
        String clave=MfaCripto.hash(nombre);
        Ventana v=cuentas.get(clave);
        if(v!=null&&reloj.millis()-v.inicio<900_000&&v.cantidad>=8) throw new LimiteAccesoException();
    }
    public synchronized void fallar(String nombre) {
        // El octavo fallo también se informa como credencial inválida; el siguiente queda limitado.
        incrementar(cuentas,MfaCripto.hash(nombre),900_000,Integer.MAX_VALUE);
    }
    public synchronized void correcto(String nombre) { cuentas.remove(MfaCripto.hash(nombre)); }
    private void incrementar(Map<String,Ventana> mapa,String clave,long duracion,int maximo) {
        long ahora=reloj.millis();mapa.entrySet().removeIf(e->ahora-e.getValue().inicio>=duracion);
        var v=mapa.get(clave);
        if(v==null && mapa.size()>=10_000) throw new LimiteAccesoException();
        if(v!=null&&v.cantidad>=maximo) throw new LimiteAccesoException();
        mapa.put(clave,new Ventana(v==null?ahora:v.inicio,v==null?1:v.cantidad+1));
    }
}

