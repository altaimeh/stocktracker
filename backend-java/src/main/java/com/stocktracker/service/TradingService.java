package com.stocktracker.service;

import com.stocktracker.dto.TradingDtos.*;
import com.stocktracker.model.*;
import com.stocktracker.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

/**
 * Executes paper stock orders. Market orders only — fill at the current
 * yfinance price (or last close after hours). Maintains weighted-average
 * cost basis on opens, computes realized P&L on closes.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TradingService {

    private final AccountRepository accountRepository;
    private final StockPositionRepository positionRepository;
    private final OrderRepository orderRepository;
    private final AccountService accountService;
    private final MarketDataClient marketData;

    @Transactional
    public Order placeStockOrder(UUID userId, StockOrderRequest req) {
        String symbol = req.getSymbol().toUpperCase().trim();
        String side   = req.getSide().toUpperCase().trim();
        BigDecimal qty = req.getQuantity();

        if (qty.signum() <= 0) {
            throw new IllegalArgumentException("Quantity must be positive");
        }

        BigDecimal fillPrice = marketData.getCurrentPrice(symbol)
                .orElseThrow(() -> new IllegalStateException(
                        "Could not fetch a fill price for " + symbol + ". Try again."));

        Account account = accountService.getOrCreate(userId);

        if ("BUY".equals(side)) return executeBuy(account, symbol, qty, fillPrice);
        if ("SELL".equals(side)) return executeSell(account, symbol, qty, fillPrice);
        throw new IllegalArgumentException("Side must be BUY or SELL");
    }

    private Order executeBuy(Account account, String symbol, BigDecimal qty, BigDecimal price) {
        BigDecimal cost = qty.multiply(price).setScale(4, RoundingMode.HALF_UP);

        if (account.getCashBalance().compareTo(cost) < 0) {
            throw new IllegalArgumentException(String.format(
                    "Insufficient cash. Need $%s, have $%s.",
                    cost.toPlainString(), account.getCashBalance().toPlainString()));
        }

        // Update position with weighted-average cost basis
        StockPosition pos = positionRepository.findByAccountIdAndSymbol(account.getUserId(), symbol)
                .orElse(null);

        if (pos == null) {
            pos = StockPosition.builder()
                    .accountId(account.getUserId())
                    .symbol(symbol)
                    .quantity(qty)
                    .avgCost(price)
                    .build();
        } else {
            BigDecimal newQty = pos.getQuantity().add(qty);
            BigDecimal newBasis = pos.getQuantity().multiply(pos.getAvgCost())
                    .add(cost)
                    .divide(newQty, 4, RoundingMode.HALF_UP);
            pos.setQuantity(newQty);
            pos.setAvgCost(newBasis);
        }
        positionRepository.save(pos);

        account.setCashBalance(account.getCashBalance().subtract(cost));
        accountRepository.save(account);

        Order order = Order.builder()
                .accountId(account.getUserId())
                .instrumentType("STOCK")
                .symbol(symbol)
                .side("BUY")
                .quantity(qty)
                .price(price)
                .total(cost.negate())
                .build();
        log.info("BUY {} {} @ ${} (total ${})", qty, symbol, price, cost);
        return orderRepository.save(order);
    }

    private Order executeSell(Account account, String symbol, BigDecimal qty, BigDecimal price) {
        StockPosition pos = positionRepository.findByAccountIdAndSymbol(account.getUserId(), symbol)
                .orElseThrow(() -> new IllegalArgumentException(
                        "No open position in " + symbol + " to sell."));

        if (pos.getQuantity().compareTo(qty) < 0) {
            throw new IllegalArgumentException(String.format(
                    "Trying to sell %s shares of %s, but only %s held.",
                    qty.toPlainString(), symbol, pos.getQuantity().toPlainString()));
        }

        BigDecimal proceeds = qty.multiply(price).setScale(4, RoundingMode.HALF_UP);
        BigDecimal costBasisOfSold = qty.multiply(pos.getAvgCost()).setScale(4, RoundingMode.HALF_UP);
        BigDecimal realized = proceeds.subtract(costBasisOfSold);

        BigDecimal newQty = pos.getQuantity().subtract(qty);
        if (newQty.signum() == 0) {
            positionRepository.delete(pos);
        } else {
            // avg_cost stays the same on partial sells (FIFO/avg-cost both fine here)
            pos.setQuantity(newQty);
            positionRepository.save(pos);
        }

        account.setCashBalance(account.getCashBalance().add(proceeds));
        account.setRealizedPnl(account.getRealizedPnl().add(realized));
        accountRepository.save(account);

        Order order = Order.builder()
                .accountId(account.getUserId())
                .instrumentType("STOCK")
                .symbol(symbol)
                .side("SELL")
                .quantity(qty)
                .price(price)
                .total(proceeds)
                .realizedPnl(realized)
                .build();
        log.info("SELL {} {} @ ${} (realized ${})", qty, symbol, price, realized);
        return orderRepository.save(order);
    }
}
