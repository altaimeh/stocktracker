package com.stocktracker.repository;

import com.stocktracker.model.OptionPosition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OptionPositionRepository extends JpaRepository<OptionPosition, Long> {

    List<OptionPosition> findByAccountIdOrderByExpirationAscStrikeAsc(UUID accountId);

    Optional<OptionPosition> findByAccountIdAndUnderlyingAndExpirationAndStrikeAndOptionType(
            UUID accountId, String underlying, LocalDate expiration,
            BigDecimal strike, String optionType);

    void deleteByAccountId(UUID accountId);
}
