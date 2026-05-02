package com.stocktracker.controller;

import com.stocktracker.model.Stock;
import com.stocktracker.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/stocks")
@RequiredArgsConstructor
public class StockController {

    private final StockRepository stockRepository;

    @GetMapping("/public/all")
    public ResponseEntity<List<Stock>> getAllStocks() {
        return ResponseEntity.ok(stockRepository.findByIsActiveTrueOrderBySymbol());
    }

    @GetMapping("/public/search")
    public ResponseEntity<List<Stock>> search(@RequestParam String q) {
        String query = q.toLowerCase();
        List<Stock> all = stockRepository.findByIsActiveTrueOrderBySymbol();
        List<Stock> filtered = all.stream()
            .filter(s -> s.getSymbol().toLowerCase().contains(query)
                      || s.getCompanyName().toLowerCase().contains(query))
            .limit(10)
            .toList();
        return ResponseEntity.ok(filtered);
    }

    @GetMapping("/public/count")
    public ResponseEntity<Map<String, Object>> count() {
        long count = stockRepository.countByIsActiveTrue();
        return ResponseEntity.ok(Map.of("count", count, "limit", 50, "canAddMore", count < 50));
    }

    @PostMapping("/admin/add")
    public ResponseEntity<Stock> addStock(@RequestBody Stock stock) {
        long count = stockRepository.countByIsActiveTrue();
        if (count >= 50) {
            throw new IllegalStateException("Stock limit of 50 reached. Remove a stock before adding a new one.");
        }
        stock.setIsActive(true);
        return ResponseEntity.ok(stockRepository.save(stock));
    }
}
