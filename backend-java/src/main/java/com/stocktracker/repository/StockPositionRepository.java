package com.stocktracker.repository;

import com.stocktracker.model.StockPosition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StockPositionRepository extends JpaRepository<StockPosition, Long> {
    List<StockPosition> findByAccountIdOrderBySymbol(UUID accountId);
    Optional<StockPosition> findByAccountIdAndSymbol(UUID accountId, String symbol);
    void deleteByAccountId(UUID accountId);
}
