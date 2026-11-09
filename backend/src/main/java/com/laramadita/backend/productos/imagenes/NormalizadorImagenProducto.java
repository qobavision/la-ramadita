package com.laramadita.backend.productos.imagenes;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Locale;
import javax.imageio.*;
import javax.imageio.stream.*;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

@Component
public class NormalizadorImagenProducto {
    public static final int MAX_BYTES=1024*1024, MAX_LADO=1600, LADO_GUARDADO=800;
    public byte[] normalizar(MultipartFile archivo) {
        if(archivo==null||archivo.isEmpty()) throw error("Selecciona una imagen.");
        if(archivo.getSize()>MAX_BYTES) throw error("La imagen debe pesar como máximo 1 MB.");
        String nombre=archivo.getOriginalFilename();
        if(nombre==null||nombre.length()>180||nombre.contains("/")||nombre.contains("\\")||nombre.chars().anyMatch(c->c<32))
            throw error("El nombre del archivo no es válido.");
        String extension=nombre.substring(nombre.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
        String esperado=switch(extension) { case "jpg","jpeg" -> "jpeg"; case "png" -> "png"; case "webp" -> "webp"; default -> ""; };
        String mime=archivo.getContentType();
        if(esperado.isEmpty()||mime==null||!mime.equalsIgnoreCase("image/"+esperado))
            throw error("Usa una imagen WebP, JPG/JPEG o PNG.");
        try {
            byte[] entrada;
            try(InputStream stream=archivo.getInputStream()) { entrada=stream.readNBytes(MAX_BYTES+1); }
            if(entrada.length>MAX_BYTES) throw error("La imagen debe pesar como máximo 1 MB.");
            try(var in=new MemoryCacheImageInputStream(new ByteArrayInputStream(entrada))) {
                var lectores=ImageIO.getImageReaders(in);
                if(!lectores.hasNext()) throw error("El archivo no contiene una imagen válida.");
                ImageReader lector=lectores.next();
                try {
                    lector.setInput(in,true,true);
                    String formato=lector.getFormatName().toLowerCase(Locale.ROOT);
                    if(formato.equals("jpg")) formato="jpeg";
                    if(!formato.equals(esperado)) throw error("El contenido de la imagen no coincide con su formato.");
                    int ancho=lector.getWidth(0),alto=lector.getHeight(0);
                    if(ancho<1||alto<1||ancho>MAX_LADO||alto>MAX_LADO)
                        throw error("La resolución máxima es 1600 × 1600 px.");
                    BufferedImage original=lector.read(0);
                    double escala=Math.min(1d,(double)LADO_GUARDADO/Math.max(ancho,alto));
                    int w=Math.max(1,(int)Math.round(ancho*escala)),h=Math.max(1,(int)Math.round(alto*escala));
                    BufferedImage limpia=new BufferedImage(w,h,BufferedImage.TYPE_INT_RGB);
                    Graphics2D g=limpia.createGraphics();
                    try {
                        g.setColor(Color.WHITE);g.fillRect(0,0,w,h);
                        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                        g.drawImage(original,0,0,w,h,null);
                    } finally { g.dispose(); original.flush(); }
                    ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                    ImageWriter escritor=ImageIO.getImageWritersByFormatName("jpeg").next();
                    try(var out=new MemoryCacheImageOutputStream(bytes)) {
                        escritor.setOutput(out);
                        var parametros=escritor.getDefaultWriteParam();
                        parametros.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);parametros.setCompressionQuality(0.85f);
                        escritor.write(null,new IIOImage(limpia,null,null),parametros);
                    } finally { escritor.dispose(); limpia.flush(); }
                    if(bytes.size()>MAX_BYTES) throw error("No se pudo optimizar la imagen a menos de 1 MB.");
                    return bytes.toByteArray();
                } finally { lector.dispose(); }
            }
        } catch(ReglaNegocioException e) { throw e; }
        catch(IOException|RuntimeException e) { throw error("No se pudo leer la imagen. Selecciona un archivo válido."); }
    }
    private static ReglaNegocioException error(String mensaje) { return new ReglaNegocioException(mensaje); }
}

