package com.stocktracker.repository;

import com.stocktracker.model.PortfolioSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Repository
public interface PortfolioSnapshotRepository extends JpaRepository<PortfolioSnapshot, Long> {
    List<PortfolioSnapshot> findByAccountIdOrderBySnapshotDateAsc(UUID accountId);
    boolean existsByAccountIdAndSnapshotDate(UUID accountId, LocalDate date);
    void deleteByAccountId(UUID accountId);
}
