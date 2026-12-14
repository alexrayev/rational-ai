package com.rationalai.user;

import com.rationalai.audit.AuditLogService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
public class UserRoleService {

    private final JdbcTemplate jdbc;
    private final AuditLogService auditLogService;

    public UserRoleService(JdbcTemplate jdbc, AuditLogService auditLogService) {
        this.jdbc = jdbc;
        this.auditLogService = auditLogService;
    }

    public List<UserRoleController.MemberDto> getMembers(UUID workspaceId) {
        String sql = """
            SELECT u.id, u.full_name, u.title, u.email, wm.role, u.status, u.last_active_at::text
            FROM users u
            JOIN workspace_members wm ON u.id = wm.user_id
            WHERE wm.workspace_id = ?
            ORDER BY u.created_at ASC
        """;
        return jdbc.query(sql, (rs, rowNum) -> new UserRoleController.MemberDto(
                UUID.fromString(rs.getString("id")),
                rs.getString("full_name"),
                rs.getString("title"),
                rs.getString("email"),
                rs.getString("role"),
                rs.getString("status"),
                rs.getString("last_active_at")
        ), workspaceId);
    }

    @Transactional
    public UserRoleController.MemberDto inviteMember(UUID workspaceId, UserRoleController.InviteRequest req) {
        validateInvite(req);
        UUID userId = UUID.randomUUID();
        jdbc.update(
            "INSERT INTO users (id, full_name, title, email, password_hash, status) VALUES (?, ?, ?, ?, ?, 'PENDING') ON CONFLICT (email) DO NOTHING",
            userId, req.fullName(), req.title(), req.email(), "INVITE_PENDING"
        );
        UUID resolvedId = jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, req.email());
        jdbc.update(
            "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (?, ?, ?) ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role",
            workspaceId, resolvedId, req.role()
        );
        auditLogService.record(workspaceId, "Invited " + req.fullName() + " (" + req.role() + ")", "USER");
        return new UserRoleController.MemberDto(resolvedId, req.fullName(), req.title(), req.email(), req.role(), "Pending", "Invited just now");
    }

    @Transactional
    public void updateMemberRole(UUID workspaceId, UUID userId, String newRole) {
        if (newRole == null || !Set.of("ADMIN", "ARCHITECT", "DEVELOPER", "VIEWER").contains(newRole)) {
            throw new ResponseStatusException(
                    BAD_REQUEST, "Role must be ADMIN, ARCHITECT, DEVELOPER, or VIEWER.");
        }
        jdbc.update("UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ?", newRole, workspaceId, userId);
        auditLogService.record(workspaceId, "Updated role for user " + userId + " to " + newRole, "ROLE");
    }

    private static void validateInvite(UserRoleController.InviteRequest request) {
        if (request == null || request.email() == null || request.email().isBlank()
                || request.fullName() == null || request.fullName().isBlank()
                || request.role() == null
                || !Set.of("ADMIN", "ARCHITECT", "DEVELOPER", "VIEWER").contains(request.role())) {
            throw new ResponseStatusException(
                    BAD_REQUEST, "Invite requires a name, email, and valid role.");
        }
    }
}
