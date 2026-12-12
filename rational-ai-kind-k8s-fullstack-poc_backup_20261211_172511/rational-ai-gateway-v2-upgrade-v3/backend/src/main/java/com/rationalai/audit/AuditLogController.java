package com.rationalai.audit;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@RestController
@RequestMapping("/api/audit")
public class AuditLogController {
    private final AuditLogService auditLogService;

    public AuditLogController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER')")
    public List<Map<String, Object>> recentActivity(@AuthenticationPrincipal Jwt jwt) {
        String workspaceClaim = jwt == null ? null : jwt.getClaimAsString("workspaceId");
        if (workspaceClaim == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Authenticated token has no workspace.");
        }
        return auditLogService.recentActivity(UUID.fromString(workspaceClaim));
    }
}
