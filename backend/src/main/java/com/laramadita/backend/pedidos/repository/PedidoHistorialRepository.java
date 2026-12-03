package com.laramadita.backend.pedidos.repository;

import com.laramadita.backend.pedidos.model.PedidoHistorial;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoHistorialRepository extends JpaRepository<PedidoHistorial, Integer> {
}
