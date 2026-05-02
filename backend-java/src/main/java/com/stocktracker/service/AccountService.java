package com.stocktracker.service;

import com.stocktracker.model.Account;
import com.stocktracker.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Manages the cash account itself: lookups, the starting balance,
 * and the "reset portfolio" action that wipes positions/orders/snapshots
 * and restores cash to $100k. The DB trigger creates the row on user
 * registration; this service mostly reads it and offers a reset.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final StockPositionRepository stockPositionRepository;
    private final OptionPositionRepository optionPositionRepository;
    private final OrderRepository orderRepository;
    private final PortfolioSnapshotRepository snapshotRepository;

    private static final BigDecimal DEFAULT_STARTING_BALANCE = new BigDecimal("100000.0000");

    @Transactional
    public Account getOrCreate(UUID userId) {
        return accountRepository.findById(userId).orElseGet(() -> {
            // Trigger should have created it — but just in case (e.g., user
            // registered against a DB that pre-dates the trigger).
            log.warn("Account for user {} did not exist, creating", userId);
            return accountRepository.save(Account.builder()
                    .userId(userId)
                    .cashBalance(DEFAULT_STARTING_BALANCE)
                    .startingBalance(DEFAULT_STARTING_BALANCE)
                    .realizedPnl(BigDecimal.ZERO)
                    .build());
        });
    }

    /**
     * Wipes every paper-trading row for this user and resets cash to $100k.
     * Watchlists, groups, and the user account itself are NOT touched.
     */
    @Transactional
    public Account reset(UUID userId) {
        log.info("Resetting paper-trading state for user {}", userId);
        stockPositionRepository.deleteByAccountId(userId);
        optionPositionRepository.deleteByAccountId(userId);
        orderRepository.deleteByAccountId(userId);
        snapshotRepository.deleteByAccountId(userId);

        Account account = getOrCreate(userId);
        account.setCashBalance(DEFAULT_STARTING_BALANCE);
        account.setStartingBalance(DEFAULT_STARTING_BALANCE);
        account.setRealizedPnl(BigDecimal.ZERO);
        return accountRepository.save(account);
    }
}
