package com.stocktracker.repository;

import com.stocktracker.model.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findTop50ByAccountIdOrderByCreatedAtDesc(UUID accountId);
    Page<Order> findByAccountIdOrderByCreatedAtDesc(UUID accountId, Pageable pageable);
    void deleteByAccountId(UUID accountId);
}
