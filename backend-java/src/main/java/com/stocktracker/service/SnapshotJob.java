package com.stocktracker.service;

import com.stocktracker.model.Account;
import com.stocktracker.model.PortfolioSnapshot;
import com.stocktracker.repository.AccountRepository;
import com.stocktracker.repository.PortfolioSnapshotRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Persists a portfolio_snapshots row per account once per weekday at 21:00 ET
 * (i.e., five hours after the market close, late enough that yfinance has
 * settled).  Powers the equity curve in the UI.
 *
 * Idempotent — if today's snapshot already exists for an account, it's skipped.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SnapshotJob {

    private final AccountRepository accountRepository;
    private final PortfolioSnapshotRepository snapshotRepository;
    private final PortfolioService portfolioService;

    /** 21:00 America/New_York every weekday. */
    @Scheduled(cron = "0 0 21 * * MON-FRI", zone = "America/New_York")
    @Transactional
    public void snapshotAllAccounts() {
        LocalDate today = LocalDate.now();
        log.info("Running daily portfolio snapshot for {}", today);
        int written = 0, skipped = 0;
        for (Account account : accountRepository.findAll()) {
            if (snapshotRepository.existsByAccountIdAndSnapshotDate(account.getUserId(), today)) {
                skipped++;
                continue;
            }
            try {
                var portfolio = portfolioService.getPortfolio(account.getUserId());
                var resp = portfolio.getAccount();
                BigDecimal stockValue = resp.getStockValue() != null ? resp.getStockValue() : BigDecimal.ZERO;
                BigDecimal optionValue = resp.getOptionValue() != null ? resp.getOptionValue() : BigDecimal.ZERO;
                BigDecimal total = resp.getTotalEquity();

                snapshotRepository.save(PortfolioSnapshot.builder()
                        .accountId(account.getUserId())
                        .snapshotDate(today)
                        .cash(account.getCashBalance())
                        .stockValue(stockValue)
                        .optionValue(optionValue)
                        .totalValue(total)
                        .build());
                written++;
            } catch (Exception e) {
                log.error("Snapshot failed for account {}: {}", account.getUserId(), e.getMessage());
            }
        }
        log.info("Snapshot complete: {} written, {} already-existing, {} accounts total",
                written, skipped, written + skipped);
    }
}
