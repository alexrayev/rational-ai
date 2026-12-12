package com.rationalai.audit;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AuditLogService {

    private final JdbcTemplate jdbc;

    public AuditLogService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void record(UUID workspaceId, String summary, String entityType) {
        jdbc.update(
            "INSERT INTO audit_logs (id, workspace_id, action_summary, entity_type) VALUES (?, ?, ?, ?)",
            UUID.randomUUID(), workspaceId, summary, entityType
        );
    }

    public List<Map<String, Object>> recentActivity(UUID workspaceId) {
        return jdbc.queryForList(
            "SELECT id, action_summary, entity_type, created_at FROM audit_logs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 20",
            workspaceId
        );
    }
}
