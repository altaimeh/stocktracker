package com.stocktracker.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "portfolio_snapshots",
       uniqueConstraints = @UniqueConstraint(columnNames = {"account_id", "snapshot_date"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PortfolioSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "snapshot_date", nullable = false)
    private LocalDate snapshotDate;

    @Column(nullable = false, precision = 18, scale = 4)
    private BigDecimal cash;

    @Column(name = "stock_value", nullable = false, precision = 18, scale = 4)
    @Builder.Default
    private BigDecimal stockValue = BigDecimal.ZERO;

    @Column(name = "option_value", nullable = false, precision = 18, scale = 4)
    @Builder.Default
    private BigDecimal optionValue = BigDecimal.ZERO;

    @Column(name = "total_value", nullable = false, precision = 18, scale = 4)
    private BigDecimal totalValue;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
