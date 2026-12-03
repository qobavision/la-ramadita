package com.laramadita.backend.reportes.api;

import com.laramadita.backend.reportes.service.AnaliticaService;
import java.time.LocalDate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/analitica")
@PreAuthorize("hasRole('ADMINISTRADOR')")
public class AnaliticaController {
    private final AnaliticaService service;
    public AnaliticaController(AnaliticaService service) { this.service = service; }
    @GetMapping
    public AnaliticaResponse consultar(@RequestParam LocalDate desde, @RequestParam LocalDate hasta,
            @RequestParam(defaultValue = "consolidado") String unidad,
            @RequestParam(required = false) LocalDate compararDesde,
            @RequestParam(required = false) LocalDate compararHasta) {
        return service.consultar(desde, hasta, unidad, compararDesde, compararHasta);
    }
}

