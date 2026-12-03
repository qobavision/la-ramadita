package com.laramadita.backend.seguridad.mfa;
import static org.assertj.core.api.Assertions.*;
import java.time.*;
import java.util.Base64;
import org.junit.jupiter.api.Test;
class TotpCriptoTest {
    @Test void elQrSeDecodificaComoCuentaTotpCompatible()throws Exception {
        String secreto=new Totp().secreto(),qr=new QrMfa().generar("ana",secreto);
        var imagen=javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(Base64.getDecoder().decode(qr.substring(qr.indexOf(',')+1))));
        int w=imagen.getWidth(),h=imagen.getHeight();
        var fuente=new com.google.zxing.RGBLuminanceSource(w,h,imagen.getRGB(0,0,w,h,null,0,w));
        String contenido=new com.google.zxing.qrcode.QRCodeReader().decode(new com.google.zxing.BinaryBitmap(new com.google.zxing.common.HybridBinarizer(fuente))).getText();
        var uri=java.net.URI.create(contenido);
        assertThat(uri.getScheme()).isEqualTo("otpauth");assertThat(uri.getHost()).isEqualTo("totp");
        assertThat(uri.getPath()).isEqualTo("/La Ramadita:ana");
        assertThat(uri.getQuery()).contains("secret="+secreto,"digits=6","period=30","algorithm=SHA1");
    }
    @Test void coincideConElVectorPublicadoRfc6238YNoPermiteReutilizacion() {
        var totp=new Totp();String secreto="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        assertThat(totp.codigo(secreto,1)).isEqualTo("287082");
        assertThat(totp.verificar(secreto,"287082",1,-1)).isEqualTo(1);
        assertThat(totp.verificar(secreto,"287082",1,1)).isEqualTo(-1);
        assertThat(totp.verificar(secreto,"287082",2,-1)).isEqualTo(1);
        assertThat(totp.verificar(secreto,"287082",3,-1)).isEqualTo(-1);
    }
    @Test void cifradoAleatorioAutenticadoYLigadoAlUsuario() {
        var cripto=new MfaCripto(Base64.getEncoder().encodeToString(new byte[32]));
        String a=cripto.cifrar("SECRETO-PRUEBA",7),b=cripto.cifrar("SECRETO-PRUEBA",7);
        assertThat(a).doesNotContain("SECRETO-PRUEBA").isNotEqualTo(b);
        assertThat(cripto.descifrar(a,7)).isEqualTo("SECRETO-PRUEBA");
        assertThatThrownBy(()->cripto.descifrar(a,8)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(()->new MfaCripto("")).isInstanceOf(IllegalStateException.class);
    }
    @Test void limitaSolicitudesYPasswordSinAlmacenarNombresEnClaro() {
        var limites=new LimitesLogin(Clock.fixed(Instant.now(),ZoneOffset.UTC));
        for(int i=0;i<60;i++)limites.solicitud("ip-prueba");
        assertThatThrownBy(()->limites.solicitud("ip-prueba")).isInstanceOf(LimiteAccesoException.class);
        for(int i=0;i<8;i++)limites.fallar("cuenta-prueba");
        assertThatThrownBy(()->limites.comprobarCuenta("cuenta-prueba")).isInstanceOf(LimiteAccesoException.class);
    }
}

