package com.stocktracker.service;

import com.stocktracker.dto.TradingDtos.*;
import com.stocktracker.model.*;
import com.stocktracker.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Marks paper-trading positions to market. All "live" valuation goes through
 * here so the API responses to the UI are computed once and cached for the
 * length of one HTTP request.
 */
@Service
@RequiredArgsConstructor
public class PortfolioService {

    private static final BigDecimal CONTRACT_MULTIPLIER = new BigDecimal("100");

    private final AccountRepository accountRepository;
    private final StockPositionRepository stockPositionRepository;
    private final OptionPositionRepository optionPositionRepository;
    private final OrderRepository orderRepository;
    private final PortfolioSnapshotRepository snapshotRepository;
    private final com.stocktracker.repository.StockRepository stockRepository;
    private final AccountService accountService;
    private final MarketDataClient marketData;

    @Transactional(readOnly = true)
    public PortfolioResponse getPortfolio(UUID userId) {
        Account account = accountService.getOrCreate(userId);

        List<StockPosition> stockPositions = stockPositionRepository.findByAccountIdOrderBySymbol(userId);
        List<OptionPosition> optionPositions = optionPositionRepository.findByAccountIdOrderByExpirationAscStrikeAsc(userId);

        // Batch-fetch all stock prices and underlying prices in one go
        Set<String> symbols = new HashSet<>();
        stockPositions.forEach(p -> symbols.add(p.getSymbol()));
        optionPositions.forEach(p -> symbols.add(p.getUnderlying()));
        Map<String, BigDecimal> prices = marketData.getBatchPrices(symbols);

        // Stock-side metadata so the UI gets company name + sector for free
        Map<String, com.stocktracker.model.Stock> meta = stockRepository.findAll().stream()
                .collect(Collectors.toMap(com.stocktracker.model.Stock::getSymbol, s -> s, (a, b) -> a));

        List<StockPositionResponse> stockOut = stockPositions.stream()
                .map(p -> mapStockPosition(p, prices.get(p.getSymbol()), meta.get(p.getSymbol())))
                .collect(Collectors.toList());

        List<OptionPositionResponse> optionOut = optionPositions.stream()
                .map(p -> mapOptionPosition(p))
                .collect(Collectors.toList());

        BigDecimal stockValue = stockOut.stream()
                .map(p -> p.getMarketValue() != null ? p.getMarketValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal optionValue = optionOut.stream()
                .map(p -> p.getMarketValue() != null ? p.getMarketValue() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalEquity = account.getCashBalance().add(stockValue).add(optionValue);

        BigDecimal unrealized = stockOut.stream()
                .map(p -> p.getUnrealizedPnl() != null ? p.getUnrealizedPnl() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .add(optionOut.stream()
                        .map(p -> p.getUnrealizedPnl() != null ? p.getUnrealizedPnl() : BigDecimal.ZERO)
                        .reduce(BigDecimal.ZERO, BigDecimal::add));

        BigDecimal returnPct = BigDecimal.ZERO;
        if (account.getStartingBalance().signum() > 0) {
            returnPct = totalEquity.subtract(account.getStartingBalance())
                    .multiply(BigDecimal.valueOf(100))
                    .divide(account.getStartingBalance(), 4, RoundingMode.HALF_UP);
        }

        AccountResponse acc = new AccountResponse(
                account.getCashBalance(),
                account.getStartingBalance(),
                account.getRealizedPnl(),
                stockValue.setScale(4, RoundingMode.HALF_UP),
                optionValue.setScale(4, RoundingMode.HALF_UP),
                totalEquity.setScale(4, RoundingMode.HALF_UP),
                unrealized.setScale(4, RoundingMode.HALF_UP),
                returnPct,
                account.getUpdatedAt()
        );

        return new PortfolioResponse(acc, stockOut, optionOut);
    }

    private StockPositionResponse mapStockPosition(StockPosition p, BigDecimal currentPrice,
                                                    com.stocktracker.model.Stock stock) {
        BigDecimal marketValue = currentPrice == null ? null
                : currentPrice.multiply(p.getQuantity()).setScale(4, RoundingMode.HALF_UP);
        BigDecimal costBasis = p.getAvgCost().multiply(p.getQuantity()).setScale(4, RoundingMode.HALF_UP);
        BigDecimal pnl = marketValue == null ? null : marketValue.subtract(costBasis);
        BigDecimal pnlPct = (pnl == null || costBasis.signum() == 0) ? null
                : pnl.multiply(BigDecimal.valueOf(100)).divide(costBasis, 4, RoundingMode.HALF_UP);

        return new StockPositionResponse(
                p.getId(),
                p.getSymbol(),
                stock != null ? stock.getCompanyName() : p.getSymbol(),
                stock != null ? stock.getSector() : null,
                p.getQuantity(),
                p.getAvgCost(),
                currentPrice,
                marketValue,
                pnl,
                pnlPct,
                null, null,
                p.getOpenedAt()
        );
    }

    private OptionPositionResponse mapOptionPosition(OptionPosition p) {
        BigDecimal currentPremium = marketData.getOptionPremium(
                p.getUnderlying(), p.getExpiration(), p.getStrike(), p.getOptionType()
        ).orElse(null);

        BigDecimal contracts = BigDecimal.valueOf(p.getContracts());
        BigDecimal marketValue = currentPremium == null ? null
                : currentPremium.multiply(CONTRACT_MULTIPLIER).multiply(contracts).setScale(4, RoundingMode.HALF_UP);
        BigDecimal costBasis = p.getAvgPremium().multiply(CONTRACT_MULTIPLIER).multiply(contracts)
                .setScale(4, RoundingMode.HALF_UP);
        BigDecimal pnl = marketValue == null ? null : marketValue.subtract(costBasis);
        BigDecimal pnlPct = (pnl == null || costBasis.signum() == 0) ? null
                : pnl.multiply(BigDecimal.valueOf(100)).divide(costBasis, 4, RoundingMode.HALF_UP);
        int dte = (int) ChronoUnit.DAYS.between(LocalDate.now(), p.getExpiration());

        return new OptionPositionResponse(
                p.getId(),
                p.getUnderlying(),
                p.getExpiration(),
                p.getStrike(),
                p.getOptionType(),
                p.getContracts(),
                p.getAvgPremium(),
                currentPremium,
                marketValue,
                pnl,
                pnlPct,
                dte,
                p.getOpenedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrderHistory(UUID userId) {
        return orderRepository.findTop50ByAccountIdOrderByCreatedAtDesc(userId).stream()
                .map(o -> new OrderResponse(
                        o.getId(), o.getInstrumentType(), o.getSymbol(), o.getSide(),
                        o.getQuantity(), o.getPrice(), o.getTotal(), o.getRealizedPnl(),
                        o.getExpiration(), o.getStrike(), o.getOptionType(), o.getCreatedAt()))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<SnapshotResponse> getEquityCurve(UUID userId) {
        return snapshotRepository.findByAccountIdOrderBySnapshotDateAsc(userId).stream()
                .map(s -> new SnapshotResponse(
                        s.getSnapshotDate(), s.getCash(),
                        s.getStockValue(), s.getOptionValue(), s.getTotalValue()))
                .collect(Collectors.toList());
    }
}
