package com.stocktracker.controller;

import com.stocktracker.dto.TradingDtos.*;
import com.stocktracker.model.Order;
import com.stocktracker.security.UserPrincipal;
import com.stocktracker.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Paper-trading endpoints. All require auth.
 *
 *   GET  /api/trading/portfolio          → cash + positions + P&L
 *   GET  /api/trading/orders             → trade journal (last 50)
 *   GET  /api/trading/equity-curve       → daily snapshots
 *   POST /api/trading/orders/stock       → market buy/sell stock
 *   POST /api/trading/orders/option      → market buy/sell single-leg option
 *   POST /api/trading/account/reset      → wipe positions, restore $100k cash
 */
@RestController
@RequestMapping("/api/trading")
@RequiredArgsConstructor
public class TradingController {

    private final TradingService tradingService;
    private final OptionsTradingService optionsService;
    private final PortfolioService portfolioService;
    private final AccountService accountService;

    @GetMapping("/portfolio")
    public ResponseEntity<PortfolioResponse> portfolio(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(portfolioService.getPortfolio(user.getId()));
    }

    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> orders(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(portfolioService.getOrderHistory(user.getId()));
    }

    @GetMapping("/equity-curve")
    public ResponseEntity<List<SnapshotResponse>> equityCurve(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(portfolioService.getEquityCurve(user.getId()));
    }

    @PostMapping("/orders/stock")
    public ResponseEntity<OrderResponse> placeStockOrder(
            @AuthenticationPrincipal UserPrincipal user,
            @Valid @RequestBody StockOrderRequest req) {
        Order o = tradingService.placeStockOrder(user.getId(), req);
        return ResponseEntity.ok(new OrderResponse(
                o.getId(), o.getInstrumentType(), o.getSymbol(), o.getSide(),
                o.getQuantity(), o.getPrice(), o.getTotal(), o.getRealizedPnl(),
                o.getExpiration(), o.getStrike(), o.getOptionType(), o.getCreatedAt()));
    }

    @PostMapping("/orders/option")
    public ResponseEntity<OrderResponse> placeOptionOrder(
            @AuthenticationPrincipal UserPrincipal user,
            @Valid @RequestBody OptionOrderRequest req) {
        Order o = optionsService.placeOptionOrder(user.getId(), req);
        return ResponseEntity.ok(new OrderResponse(
                o.getId(), o.getInstrumentType(), o.getSymbol(), o.getSide(),
                o.getQuantity(), o.getPrice(), o.getTotal(), o.getRealizedPnl(),
                o.getExpiration(), o.getStrike(), o.getOptionType(), o.getCreatedAt()));
    }

    @PostMapping("/account/reset")
    public ResponseEntity<AccountResponse> reset(@AuthenticationPrincipal UserPrincipal user) {
        accountService.reset(user.getId());
        // Return a fresh portfolio summary so the UI updates everything in one round trip
        return ResponseEntity.ok(portfolioService.getPortfolio(user.getId()).getAccount());
    }
}
