package com.stocktracker.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "stocks")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Stock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(unique = true, nullable = false, length = 20)
    private String symbol;

    @Column(name = "company_name", nullable = false)
    private String companyName;

    private String sector;
    private String industry;

    @Column(name = "market_cap")
    private Long marketCap;

    @Column(length = 50)
    @Builder.Default
    private String exchange = "NASDAQ";

    @Column(length = 10)
    @Builder.Default
    private String currency = "USD";

    @Column(name = "is_active")
    @Builder.Default
    private Boolean isActive = true;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
