package com.stocktracker.repository;

import com.stocktracker.model.Stock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StockRepository extends JpaRepository<Stock, Integer> {
    Optional<Stock> findBySymbol(String symbol);
    List<Stock> findByIsActiveTrueOrderBySymbol();
    List<Stock> findBySymbolContainingIgnoreCaseOrCompanyNameContainingIgnoreCaseAndIsActiveTrue(String symbol, String name);
    long countByIsActiveTrue();
}
