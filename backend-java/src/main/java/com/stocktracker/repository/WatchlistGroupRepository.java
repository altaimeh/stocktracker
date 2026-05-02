package com.stocktracker.repository;

import com.stocktracker.model.WatchlistGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WatchlistGroupRepository extends JpaRepository<WatchlistGroup, UUID> {
    List<WatchlistGroup> findByUserIdOrderBySortOrderAscNameAsc(UUID userId);
    Optional<WatchlistGroup> findByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndName(UUID userId, String name);
}
