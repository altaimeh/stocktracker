package com.stocktracker.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Immutable record of an executed paper trade. Stocks AND options share this
 * table; option-only fields (expiration, strike, option_type) are NULL for stock rows.
 */
@Entity
@Table(name = "orders")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    /** "STOCK" or "OPTION". */
    @Column(name = "instrument_type", nullable = false, length = 8)
    private String instrumentType;

    /** Ticker for stocks, underlying for options. */
    @Column(nullable = false, length = 20)
    private String symbol;

    /** "BUY" or "SELL". */
    @Column(nullable = false, length = 4)
    private String side;

    /** Shares for stocks, contracts for options. */
    @Column(nullable = false, precision = 18, scale = 6)
    private BigDecimal quantity;

    /** Per-share price for stocks; per-share premium for options (×100×contracts = total). */
    @Column(nullable = false, precision = 18, scale = 4)
    private BigDecimal price;

    /** Signed cash impact: negative on BUY, positive on SELL. Stored for fast reconciliation. */
    @Column(nullable = false, precision = 18, scale = 4)
    private BigDecimal total;

    /** Realized P&L on closing trades only. NULL for opening trades. */
    @Column(name = "realized_pnl", precision = 18, scale = 4)
    private BigDecimal realizedPnl;

    @Column
    private LocalDate expiration;

    @Column(precision = 18, scale = 4)
    private BigDecimal strike;

    @Column(name = "option_type", length = 4)
    private String optionType;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
