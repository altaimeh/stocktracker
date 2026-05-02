package com.stocktracker.controller;

import com.stocktracker.dto.WatchlistDtos.*;
import com.stocktracker.security.UserPrincipal;
import com.stocktracker.service.WatchlistService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/groups")
@RequiredArgsConstructor
public class WatchlistGroupController {

    private final WatchlistService watchlistService;

    @GetMapping
    public ResponseEntity<List<GroupResponse>> getAll(@AuthenticationPrincipal UserPrincipal user) {
        return ResponseEntity.ok(watchlistService.getUserGroups(user.getId()));
    }

    @PostMapping
    public ResponseEntity<GroupResponse> create(
            @AuthenticationPrincipal UserPrincipal user,
            @Valid @RequestBody CreateGroupRequest request) {
        return ResponseEntity.ok(watchlistService.createGroup(user.getId(), request));
    }

    @PostMapping("/{groupId}/watchlists/{watchlistId}")
    public ResponseEntity<GroupResponse> addWatchlist(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID groupId,
            @PathVariable UUID watchlistId) {
        return ResponseEntity.ok(watchlistService.addWatchlistToGroup(user.getId(), groupId, watchlistId));
    }

    @DeleteMapping("/{groupId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UserPrincipal user,
            @PathVariable UUID groupId) {
        watchlistService.deleteGroup(user.getId(), groupId);
        return ResponseEntity.noContent().build();
    }
}
