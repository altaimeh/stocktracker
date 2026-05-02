package com.stocktracker.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Single-leg open option position. Long contracts only when {@code contracts > 0}.
 * Multipliers handled at service layer: 1 contract == 100 underlying shares.
 */
@Entity
@Table(name = "option_positions",
       uniqueConstraints = @UniqueConstraint(
           columnNames = {"account_id", "underlying", "expiration", "strike", "option_type"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OptionPosition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(nullable = false, length = 20)
    private String underlying;

    @Column(nullable = false)
    private LocalDate expiration;

    @Column(nullable = false, precision = 18, scale = 4)
    private BigDecimal strike;

    /** "CALL" or "PUT". */
    @Column(name = "option_type", nullable = false, length = 4)
    private String optionType;

    /** Number of contracts; positive = long. */
    @Column(nullable = false)
    private Integer contracts;

    /** Average premium paid per share (multiply by 100 × contracts for total). */
    @Column(name = "avg_premium", nullable = false, precision = 18, scale = 4)
    private BigDecimal avgPremium;

    @CreationTimestamp
    @Column(name = "opened_at", updatable = false)
    private LocalDateTime openedAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
