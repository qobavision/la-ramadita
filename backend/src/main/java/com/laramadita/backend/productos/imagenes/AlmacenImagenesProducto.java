package com.laramadita.backend.productos.imagenes;
/** Adaptador intercambiable: las claves y URLs de Producto no dependen del proveedor. */
public interface AlmacenImagenesProducto {
    String guardar(byte[] jpeg);
    byte[] leer(String clave);
    void eliminar(String clave);
}

