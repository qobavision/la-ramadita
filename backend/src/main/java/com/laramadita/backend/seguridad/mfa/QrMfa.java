package com.laramadita.backend.seguridad.mfa;
import com.google.zxing.*;
import com.google.zxing.qrcode.QRCodeWriter;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Component;

@Component
public class QrMfa {
    public String generar(String usuario,String secreto) {
        String uri="otpauth://totp/"+url("La Ramadita:"+usuario)+"?secret="+secreto+"&issuer="+url("La Ramadita")+"&algorithm=SHA1&digits=6&period=30";
        try {
            var matriz=new QRCodeWriter().encode(uri,BarcodeFormat.QR_CODE,240,240,Map.of(EncodeHintType.MARGIN,2));
            var imagen=new BufferedImage(240,240,BufferedImage.TYPE_INT_RGB);
            for(int y=0;y<240;y++)for(int x=0;x<240;x++)imagen.setRGB(x,y,matriz.get(x,y)?0:0xffffff);
            var bytes=new ByteArrayOutputStream();ImageIO.write(imagen,"png",bytes);imagen.flush();
            return "data:image/png;base64,"+Base64.getEncoder().encodeToString(bytes.toByteArray());
        } catch(Exception e) { throw new IllegalStateException("No se pudo generar el QR."); }
    }
    private static String url(String valor) { return URLEncoder.encode(valor,StandardCharsets.UTF_8).replace("+","%20"); }
}

