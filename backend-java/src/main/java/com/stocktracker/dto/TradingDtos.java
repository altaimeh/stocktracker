package com.stocktracker.dto;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Request/response DTOs for paper-trading endpoints. */
public class TradingDtos {

    // ── Account ─────────────────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AccountResponse {
        private BigDecimal cashBalance;
        private BigDecimal startingBalance;
        private BigDecimal realizedPnl;
        private BigDecimal stockValue;
        private BigDecimal optionValue;
        private BigDecimal totalEquity;
        private BigDecimal unrealizedPnl;       // sum across positions, marked-to-market
        private BigDecimal totalReturnPct;      // (totalEquity - startingBalance) / startingBalance * 100
        private LocalDateTime updatedAt;
    }

    // ── Stock orders ────────────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class StockOrderRequest {
        @NotBlank private String symbol;
        @NotBlank @Pattern(regexp = "BUY|SELL") private String side;
        @NotNull @DecimalMin(value = "0.000001", message = "Quantity must be positive")
        private BigDecimal quantity;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class StockPositionResponse {
        private Long id;
        private String symbol;
        private String companyName;     // joined from stocks table
        private String sector;
        private BigDecimal quantity;
        private BigDecimal avgCost;
        private BigDecimal currentPrice;
        private BigDecimal marketValue;
        private BigDecimal unrealizedPnl;
        private BigDecimal unrealizedPnlPct;
        private BigDecimal dayChange;     // current_price - prev_close, × qty
        private BigDecimal dayChangePct;
        private LocalDateTime openedAt;
    }

    // ── Option orders ───────────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class OptionOrderRequest {
        @NotBlank private String underlying;
        @NotNull  private LocalDate expiration;
        @NotNull  @DecimalMin("0.01") private BigDecimal strike;
        @NotBlank @Pattern(regexp = "CALL|PUT") private String optionType;
        @NotBlank @Pattern(regexp = "BUY|SELL") private String side;
        @NotNull  @Min(1) private Integer contracts;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class OptionPositionResponse {
        private Long id;
        private String underlying;
        private LocalDate expiration;
        private BigDecimal strike;
        private String optionType;
        private Integer contracts;
        private BigDecimal avgPremium;
        private BigDecimal currentPremium;
        private BigDecimal marketValue;       // currentPremium × contracts × 100
        private BigDecimal unrealizedPnl;
        private BigDecimal unrealizedPnlPct;
        private Integer daysToExpiry;
        private LocalDateTime openedAt;
    }

    // ── Order history ───────────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class OrderResponse {
        private Long id;
        private String instrumentType;
        private String symbol;
        private String side;
        private BigDecimal quantity;
        private BigDecimal price;
        private BigDecimal total;
        private BigDecimal realizedPnl;
        private LocalDate expiration;
        private BigDecimal strike;
        private String optionType;
        private LocalDateTime createdAt;
    }

    // ── Portfolio summary ───────────────────────────────────────────────

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class PortfolioResponse {
        private AccountResponse account;
        private List<StockPositionResponse> stockPositions;
        private List<OptionPositionResponse> optionPositions;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SnapshotResponse {
        private LocalDate date;
        private BigDecimal cash;
        private BigDecimal stockValue;
        private BigDecimal optionValue;
        private BigDecimal totalValue;
    }
}
