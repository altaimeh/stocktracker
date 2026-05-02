package com.stocktracker.controller;

import com.stocktracker.dto.WatchlistDtos.*;
import com.stocktracker.security.UserPrincipal;
import com.stocktracker.service.WatchlistService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/watchlists")
@RequiredArgsConstructor
public class WatchlistController {

    private final WatchlistService watchlistService;

    @GetMapping
    public ResponseEntity<List<WatchlistResponse>> getAll(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(watchlistService.getUserWatchlists(user.getId()));
    }

    @PostMapping
    public ResponseEntity<WatchlistResponse> create(
            @AuthenticationPrincipal UserPrincipal user,
            @Valid @RequestBody CreateWatchlistRequest request) {
        return ResponseEntity.ok(watchlistService.createWatchlist(user.getId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<WatchlistResponse> update(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID id,
            @RequestBody UpdateWatchlistRequest request) {
        return ResponseEntity.ok(watchlistService.updateWatchlist(user.getId(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID id) {
        watchlistService.deleteWatchlist(user.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/stocks")
    public ResponseEntity<WatchlistResponse> addStock(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID id,
            @RequestBody AddStockRequest request) {
        return ResponseEntity.ok(watchlistService.addStockToWatchlist(user.getId(), id, request));
    }

    @DeleteMapping("/{id}/stocks/{stockId}")
    public ResponseEntity<WatchlistResponse> removeStock(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID id,
            @PathVariable Integer stockId) {
        return ResponseEntity.ok(watchlistService.removeStockFromWatchlist(user.getId(), id, stockId));
    }
}
