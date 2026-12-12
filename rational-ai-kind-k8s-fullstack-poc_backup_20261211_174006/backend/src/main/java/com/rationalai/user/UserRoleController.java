package com.rationalai.user;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@RestController
@RequestMapping("/api/users")
public class UserRoleController {

    private final UserRoleService userRoleService;

    public UserRoleController(UserRoleService userRoleService) {
        this.userRoleService = userRoleService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER')")
    public List<MemberDto> listWorkspaceMembers(@AuthenticationPrincipal Jwt jwt) {
        return userRoleService.getMembers(workspaceId(jwt));
    }

    @PostMapping("/invite")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MemberDto> inviteUser(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody InviteRequest request) {
        return ResponseEntity.ok(userRoleService.inviteMember(workspaceId(jwt), request));
    }

    @PatchMapping("/{userId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> updateRole(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID userId,
            @RequestBody Map<String, String> body) {
        userRoleService.updateMemberRole(workspaceId(jwt), userId, body.get("role"));
        return ResponseEntity.noContent().build();
    }

    private static UUID workspaceId(Jwt jwt) {
        String claim = jwt == null ? null : jwt.getClaimAsString("workspaceId");
        if (claim == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Authenticated token has no workspace.");
        }
        return UUID.fromString(claim);
    }

    public record MemberDto(UUID id, String fullName, String title, String email, String role, String status, String lastActive) {}
    public record InviteRequest(String email, String fullName, String title, String role) {}
}
