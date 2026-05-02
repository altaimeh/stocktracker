package com.stocktracker.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Paper-trading account, one per user. The user_id IS the primary key — there's
 * a 1:1 relationship enforced by the schema and the {@link MapsId} mapping below.
 * Auto-created on user registration via a Postgres trigger.
 */
@Entity
@Table(name = "accounts")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Account {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "cash_balance", nullable = false, precision = 18, scale = 4)
    @Builder.Default
    private BigDecimal cashBalance = new BigDecimal("100000.0000");

    @Column(name = "starting_balance", nullable = false, precision = 18, scale = 4)
    @Builder.Default
    private BigDecimal startingBalance = new BigDecimal("100000.0000");

    @Column(name = "realized_pnl", nullable = false, precision = 18, scale = 4)
    @Builder.Default
    private BigDecimal realizedPnl = BigDecimal.ZERO;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
