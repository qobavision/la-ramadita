package com.laramadita.backend.caja.api;

import com.laramadita.backend.caja.service.CajaService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/caja")
@PreAuthorize("isAuthenticated()")
public class CajaController {
    private final CajaService caja;
    public CajaController(CajaService caja) { this.caja = caja; }
    @GetMapping public CajaResponse.Estado listar(Principal u) { return caja.listar(u.getName()); }
    @PostMapping("/sesiones") @ResponseStatus(HttpStatus.CREATED)
    public CajaResponse.Sesion abrir(@Valid @RequestBody CajaRequest.Apertura r, Principal u) { return caja.abrir(r, u.getName()); }
    @PostMapping("/sesiones/{id}/cierre")
    public CajaResponse.Sesion cerrar(@PathVariable Integer id, @Valid @RequestBody CajaRequest.Cierre r, Principal u) { return caja.cerrar(id, r, u.getName()); }
    @PostMapping("/sesiones/{id}/movimientos") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void mover(@PathVariable Integer id, @Valid @RequestBody CajaRequest.Movimiento r, Principal u) { caja.mover(id, r, u.getName()); }
    @GetMapping("/cuentas/{id}/precuenta")
    public CajaResponse.Precuenta precuenta(@PathVariable Integer id, Principal u) { return caja.precuenta(id, u.getName()); }
    @PostMapping("/cuentas/{id}/cobros")
    public CajaResponse.Boleta cobrar(@PathVariable Integer id, @Valid @RequestBody CajaRequest.Cobrar r, Principal u) { return caja.cobrar(id, r, u.getName()); }
}
