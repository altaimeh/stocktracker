package com.stocktracker.service;

import com.stocktracker.dto.WatchlistDtos.*;
import com.stocktracker.model.Stock;
import com.stocktracker.model.Watchlist;
import com.stocktracker.model.WatchlistGroup;
import com.stocktracker.repository.StockRepository;
import com.stocktracker.repository.WatchlistGroupRepository;
import com.stocktracker.repository.WatchlistRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class WatchlistService {

    private final WatchlistRepository watchlistRepository;
    private final WatchlistGroupRepository groupRepository;
    private final StockRepository stockRepository;
    private final UserService userService;

    // ---- Watchlists ----

    @Transactional(readOnly = true)
    public List<WatchlistResponse> getUserWatchlists(UUID userId) {
        return watchlistRepository.findByUserIdOrderBySortOrderAscNameAsc(userId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public WatchlistResponse createWatchlist(UUID userId, CreateWatchlistRequest request) {
        if (watchlistRepository.existsByUserIdAndName(userId, request.getName())) {
            throw new IllegalArgumentException("A watchlist with this name already exists");
        }
        var user = userService.getUserById(userId);
        Watchlist wl = Watchlist.builder()
                .user(user)
                .name(request.getName())
                .description(request.getDescription())
                .color(request.getColor() != null ? request.getColor() : "#22c55e")
                .build();
        return toResponse(watchlistRepository.save(wl));
    }

    @Transactional
    public WatchlistResponse updateWatchlist(UUID userId, UUID watchlistId, UpdateWatchlistRequest request) {
        Watchlist wl = watchlistRepository.findByIdAndUserId(watchlistId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Watchlist not found"));
        if (request.getName() != null) wl.setName(request.getName());
        if (request.getDescription() != null) wl.setDescription(request.getDescription());
        if (request.getColor() != null) wl.setColor(request.getColor());
        return toResponse(watchlistRepository.save(wl));
    }

    @Transactional
    public void deleteWatchlist(UUID userId, UUID watchlistId) {
        Watchlist wl = watchlistRepository.findByIdAndUserId(watchlistId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Watchlist not found"));
        watchlistRepository.delete(wl);
    }

    @Transactional
    public WatchlistResponse addStockToWatchlist(UUID userId, UUID watchlistId, AddStockRequest request) {
        Watchlist wl = watchlistRepository.findByIdAndUserId(watchlistId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Watchlist not found"));

        Stock stock;
        if (request.getStockId() != null) {
            stock = stockRepository.findById(request.getStockId())
                    .orElseThrow(() -> new IllegalArgumentException("Stock not found"));
        } else if (request.getSymbol() != null) {
            stock = stockRepository.findBySymbol(request.getSymbol().toUpperCase())
                    .orElseThrow(() -> new IllegalArgumentException("Stock symbol not found: " + request.getSymbol()));
        } else {
            throw new IllegalArgumentException("Must provide stockId or symbol");
        }

        if (!wl.getStocks().contains(stock)) {
            wl.getStocks().add(stock);
            watchlistRepository.save(wl);
        }
        return toResponse(wl);
    }

    @Transactional
    public WatchlistResponse removeStockFromWatchlist(UUID userId, UUID watchlistId, Integer stockId) {
        Watchlist wl = watchlistRepository.findByIdAndUserId(watchlistId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Watchlist not found"));
        wl.getStocks().removeIf(s -> s.getId().equals(stockId));
        return toResponse(watchlistRepository.save(wl));
    }

    // ---- Groups ----

    @Transactional(readOnly = true)
    public List<GroupResponse> getUserGroups(UUID userId) {
        return groupRepository.findByUserIdOrderBySortOrderAscNameAsc(userId)
                .stream().map(this::toGroupResponse).collect(Collectors.toList());
    }

    @Transactional
    public GroupResponse createGroup(UUID userId, CreateGroupRequest request) {
        if (groupRepository.existsByUserIdAndName(userId, request.getName())) {
            throw new IllegalArgumentException("A group with this name already exists");
        }
        var user = userService.getUserById(userId);
        WatchlistGroup group = WatchlistGroup.builder()
                .user(user)
                .name(request.getName())
                .description(request.getDescription())
                .build();
        return toGroupResponse(groupRepository.save(group));
    }

    @Transactional
    public GroupResponse addWatchlistToGroup(UUID userId, UUID groupId, UUID watchlistId) {
        WatchlistGroup group = groupRepository.findByIdAndUserId(groupId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found"));
        Watchlist wl = watchlistRepository.findByIdAndUserId(watchlistId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Watchlist not found"));
        if (!group.getWatchlists().contains(wl)) {
            group.getWatchlists().add(wl);
            groupRepository.save(group);
        }
        return toGroupResponse(group);
    }

    @Transactional
    public void deleteGroup(UUID userId, UUID groupId) {
        WatchlistGroup group = groupRepository.findByIdAndUserId(groupId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found"));
        groupRepository.delete(group);
    }

    // ---- Mappers ----

    private WatchlistResponse toResponse(Watchlist wl) {
        var r = new WatchlistResponse();
        r.setId(wl.getId());
        r.setName(wl.getName());
        r.setDescription(wl.getDescription());
        r.setColor(wl.getColor());
        r.setSortOrder(wl.getSortOrder());
        r.setCreatedAt(wl.getCreatedAt());
        r.setStocks(wl.getStocks().stream().map(s -> {
            var ss = new StockSummary();
            ss.setId(s.getId());
            ss.setSymbol(s.getSymbol());
            ss.setCompanyName(s.getCompanyName());
            ss.setSector(s.getSector());
            ss.setExchange(s.getExchange());
            return ss;
        }).collect(Collectors.toList()));
        return r;
    }

    private GroupResponse toGroupResponse(WatchlistGroup g) {
        var r = new GroupResponse();
        r.setId(g.getId());
        r.setName(g.getName());
        r.setDescription(g.getDescription());
        r.setSortOrder(g.getSortOrder());
        r.setCreatedAt(g.getCreatedAt());
        r.setWatchlists(g.getWatchlists().stream().map(this::toResponse).collect(Collectors.toList()));
        return r;
    }
}
