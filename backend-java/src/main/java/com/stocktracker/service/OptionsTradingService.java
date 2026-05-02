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
import java.time.LocalDate;
import java.util.UUID;

/**
 * Single-leg options orders. We support buy-to-open and sell-to-close on long
 * positions only — short / "sell to open" naked options are deliberately out
 * of scope to keep the simulator beginner-friendly.
 *
 * 1 contract = 100 shares of the underlying. Premium is quoted per share, so
 * the dollar cost of a contract is {@code premium × 100 × contracts}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OptionsTradingService {

    private static final BigDecimal CONTRACT_MULTIPLIER = new BigDecimal("100");

    private final AccountRepository accountRepository;
    private final OptionPositionRepository positionRepository;
    private final OrderRepository orderRepository;
    private final AccountService accountService;
    private final MarketDataClient marketData;

    @Transactional
    public Order placeOptionOrder(UUID userId, OptionOrderRequest req) {
        String underlying = req.getUnderlying().toUpperCase().trim();
        String type       = req.getOptionType().toUpperCase().trim();
        String side       = req.getSide().toUpperCase().trim();
        LocalDate expiry  = req.getExpiration();
        BigDecimal strike = req.getStrike();
        int contracts     = req.getContracts();

        if (contracts <= 0) throw new IllegalArgumentException("Contracts must be positive");
        if (expiry.isBefore(LocalDate.now()))
            throw new IllegalArgumentException("Expiration date is in the past");

        BigDecimal premium = marketData.getOptionPremium(underlying, expiry, strike, type)
                .orElseThrow(() -> new IllegalStateException(
                        "Could not fetch a premium for that contract. Check the strike/expiry."));

        Account account = accountService.getOrCreate(userId);

        if ("BUY".equals(side))
            return executeOpen(account, underlying, expiry, strike, type, contracts, premium);
        if ("SELL".equals(side))
            return executeClose(account, underlying, expiry, strike, type, contracts, premium);
        throw new IllegalArgumentException("Side must be BUY or SELL");
    }

    private Order executeOpen(Account account, String underlying, LocalDate expiry,
                              BigDecimal strike, String type, int contracts, BigDecimal premium) {
        BigDecimal contractsBd = BigDecimal.valueOf(contracts);
        BigDecimal cost = premium.multiply(CONTRACT_MULTIPLIER).multiply(contractsBd)
                .setScale(4, RoundingMode.HALF_UP);

        if (account.getCashBalance().compareTo(cost) < 0) {
            throw new IllegalArgumentException(String.format(
                    "Insufficient cash. Need $%s, have $%s.",
                    cost.toPlainString(), account.getCashBalance().toPlainString()));
        }

        OptionPosition pos = positionRepository
                .findByAccountIdAndUnderlyingAndExpirationAndStrikeAndOptionType(
                        account.getUserId(), underlying, expiry, strike, type)
                .orElse(null);

        if (pos == null) {
            pos = OptionPosition.builder()
                    .accountId(account.getUserId())
                    .underlying(underlying)
                    .expiration(expiry)
                    .strike(strike)
                    .optionType(type)
                    .contracts(contracts)
                    .avgPremium(premium)
                    .build();
        } else {
            int newContracts = pos.getContracts() + contracts;
            BigDecimal weighted = pos.getAvgPremium().multiply(BigDecimal.valueOf(pos.getContracts()))
                    .add(premium.multiply(contractsBd))
                    .divide(BigDecimal.valueOf(newContracts), 4, RoundingMode.HALF_UP);
            pos.setContracts(newContracts);
            pos.setAvgPremium(weighted);
        }
        positionRepository.save(pos);

        account.setCashBalance(account.getCashBalance().subtract(cost));
        accountRepository.save(account);

        Order order = Order.builder()
                .accountId(account.getUserId())
                .instrumentType("OPTION")
                .symbol(underlying)
                .side("BUY")
                .quantity(BigDecimal.valueOf(contracts))
                .price(premium)
                .total(cost.negate())
                .expiration(expiry)
                .strike(strike)
                .optionType(type)
                .build();
        return orderRepository.save(order);
    }

    private Order executeClose(Account account, String underlying, LocalDate expiry,
                               BigDecimal strike, String type, int contracts, BigDecimal premium) {
        OptionPosition pos = positionRepository
                .findByAccountIdAndUnderlyingAndExpirationAndStrikeAndOptionType(
                        account.getUserId(), underlying, expiry, strike, type)
                .orElseThrow(() -> new IllegalArgumentException(
                        "No open position in that contract to close."));

        if (pos.getContracts() < contracts) {
            throw new IllegalArgumentException(String.format(
                    "Trying to close %d contracts but only %d held.", contracts, pos.getContracts()));
        }

        BigDecimal contractsBd = BigDecimal.valueOf(contracts);
        BigDecimal proceeds = premium.multiply(CONTRACT_MULTIPLIER).multiply(contractsBd)
                .setScale(4, RoundingMode.HALF_UP);
        BigDecimal costBasis = pos.getAvgPremium().multiply(CONTRACT_MULTIPLIER).multiply(contractsBd)
                .setScale(4, RoundingMode.HALF_UP);
        BigDecimal realized = proceeds.subtract(costBasis);

        int remaining = pos.getContracts() - contracts;
        if (remaining == 0) {
            positionRepository.delete(pos);
        } else {
            pos.setContracts(remaining);
            positionRepository.save(pos);
        }

        account.setCashBalance(account.getCashBalance().add(proceeds));
        account.setRealizedPnl(account.getRealizedPnl().add(realized));
        accountRepository.save(account);

        Order order = Order.builder()
                .accountId(account.getUserId())
                .instrumentType("OPTION")
                .symbol(underlying)
                .side("SELL")
                .quantity(contractsBd)
                .price(premium)
                .total(proceeds)
                .realizedPnl(realized)
                .expiration(expiry)
                .strike(strike)
                .optionType(type)
                .build();
        return orderRepository.save(order);
    }
}
