package com.stocktracker.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public class WatchlistDtos {

    @Data
    public static class CreateWatchlistRequest {
        @NotBlank @Size(max = 100)
        private String name;
        private String description;
        @Size(max = 7)
        private String color = "#22c55e";
    }

    @Data
    public static class UpdateWatchlistRequest {
        @Size(max = 100)
        private String name;
        private String description;
        @Size(max = 7)
        private String color;
    }

    @Data
    public static class WatchlistResponse {
        private UUID id;
        private String name;
        private String description;
        private String color;
        private Integer sortOrder;
        private List<StockSummary> stocks;
        private LocalDateTime createdAt;
    }

    @Data
    public static class StockSummary {
        private Integer id;
        private String symbol;
        private String companyName;
        private String sector;
        private String exchange;
    }

    @Data
    public static class CreateGroupRequest {
        @NotBlank @Size(max = 100)
        private String name;
        private String description;
    }

    @Data
    public static class GroupResponse {
        private UUID id;
        private String name;
        private String description;
        private Integer sortOrder;
        private List<WatchlistResponse> watchlists;
        private LocalDateTime createdAt;
    }

    @Data
    public static class AddStockRequest {
        private Integer stockId;
        private String symbol;
    }
}
