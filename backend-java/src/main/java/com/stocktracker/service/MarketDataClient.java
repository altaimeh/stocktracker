package com.stocktracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;

/**
 * Thin HTTP client that proxies into the Python market-data service.
 * Used by trading services to mark positions to market and to fetch the
 * fill price for a paper trade.
 *
 * Failures are intentionally swallowed and logged — callers receive empty
 * Optionals so trade execution can degrade gracefully (e.g., reject the
 * order with a clear message rather than 500-ing).
 */
@Slf4j
@Service
public class MarketDataClient {

    private final WebClient webClient;

    public MarketDataClient(@Value("${app.python-service-url}") String pythonUrl) {
        this.webClient = WebClient.builder()
                .baseUrl(pythonUrl)
                .defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    /** Latest price for a stock symbol. Returns empty on any error. */
    public Optional<BigDecimal> getCurrentPrice(String symbol) {
        try {
            JsonNode body = webClient.get()
                    .uri("/api/prices/{s}", symbol)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(Duration.ofSeconds(8))
                    .onErrorResume(e -> {
                        log.warn("getCurrentPrice({}) failed: {}", symbol, e.getMessage());
                        return Mono.empty();
                    })
                    .block();
            if (body == null || body.get("price") == null || body.get("price").isNull()) return Optional.empty();
            return Optional.of(BigDecimal.valueOf(body.get("price").asDouble()));
        } catch (Exception e) {
            log.warn("getCurrentPrice({}) exception: {}", symbol, e.getMessage());
            return Optional.empty();
        }
    }

    /** Batch price lookup. Returns a map of symbol → price (missing entries omitted). */
    public Map<String, BigDecimal> getBatchPrices(Collection<String> symbols) {
        if (symbols == null || symbols.isEmpty()) return Map.of();
        try {
            JsonNode arr = webClient.post()
                    .uri("/api/prices/batch")
                    .contentType(MediaType.APPLICATION_JSON)
                    .bodyValue(symbols)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(Duration.ofSeconds(15))
                    .onErrorResume(e -> {
                        log.warn("getBatchPrices failed: {}", e.getMessage());
                        return Mono.empty();
                    })
                    .block();
            Map<String, BigDecimal> out = new HashMap<>();
            if (arr != null && arr.isArray()) {
                for (JsonNode node : arr) {
                    if (node.get("symbol") == null) continue;
                    String sym = node.get("symbol").asText();
                    JsonNode p = node.get("price");
                    if (p != null && !p.isNull()) {
                        out.put(sym, BigDecimal.valueOf(p.asDouble()));
                    }
                }
            }
            return out;
        } catch (Exception e) {
            log.warn("getBatchPrices exception: {}", e.getMessage());
            return Map.of();
        }
    }

    /**
     * Live quote for a single option contract (mid-price between bid/ask, or last).
     * Returns empty if the contract isn't found in the chain.
     */
    public Optional<BigDecimal> getOptionPremium(String underlying, LocalDate expiration,
                                                  BigDecimal strike, String optionType) {
        try {
            JsonNode body = webClient.get()
                    .uri(uri -> uri.path("/api/options/{s}/quote")
                            .queryParam("expiration", expiration.toString())
                            .queryParam("strike", strike.toPlainString())
                            .queryParam("type", optionType.toLowerCase())
                            .build(underlying))
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(Duration.ofSeconds(8))
                    .onErrorResume(e -> {
                        log.warn("getOptionPremium({} {} {} {}) failed: {}",
                                underlying, expiration, strike, optionType, e.getMessage());
                        return Mono.empty();
                    })
                    .block();
            if (body == null || body.get("price") == null || body.get("price").isNull()) return Optional.empty();
            return Optional.of(BigDecimal.valueOf(body.get("price").asDouble()));
        } catch (Exception e) {
            log.warn("getOptionPremium exception: {}", e.getMessage());
            return Optional.empty();
        }
    }
}
