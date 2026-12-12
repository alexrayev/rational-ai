package com.rationalai.user;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
public class UserRoleController {

    private final UserRoleService userRoleService;

    public UserRoleController(UserRoleService userRoleService) {
        this.userRoleService = userRoleService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER')")
    public List<MemberDto> listWorkspaceMembers(@RequestHeader("X-Workspace-Id") UUID workspaceId) {
        return userRoleService.getMembers(workspaceId);
    }

    @PostMapping("/invite")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MemberDto> inviteUser(
            @RequestHeader("X-Workspace-Id") UUID workspaceId,
            @RequestBody InviteRequest request) {
        return ResponseEntity.ok(userRoleService.inviteMember(workspaceId, request));
    }

    @PatchMapping("/{userId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> updateRole(
            @RequestHeader("X-Workspace-Id") UUID workspaceId,
            @PathVariable UUID userId,
            @RequestBody Map<String, String> body) {
        userRoleService.updateMemberRole(workspaceId, userId, body.get("role"));
        return ResponseEntity.noContent().build();
    }

    public record MemberDto(UUID id, String fullName, String title, String email, String role, String status, String lastActive) {}
    public record InviteRequest(String email, String fullName, String title, String role) {}
}
