package com.rationalai.workspace;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@RestController
@RequestMapping("/api/workspace")
public class WorkspaceController {
    private final WorkspaceProjectService workspaceProjectService;

    public WorkspaceController(WorkspaceProjectService workspaceProjectService) {
        this.workspaceProjectService = workspaceProjectService;
    }

    @GetMapping
    public WorkspaceProjectService.WorkspaceSnapshot getWorkspace(@AuthenticationPrincipal Jwt jwt) {
        return workspaceProjectService.getWorkspace(workspaceId(jwt));
    }

    @PostMapping("/project")
    @PreAuthorize("hasRole('ADMIN')")
    public JsonNode createProject(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody CreateProjectRequest request) {
        if (request == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Project details are required.");
        }
        return workspaceProjectService.createProject(workspaceId(jwt), request.name(), request.description());
    }

    @PutMapping("/project")
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER')")
    public JsonNode updateProject(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody JsonNode project) {
        return workspaceProjectService.updateProject(workspaceId(jwt), project);
    }

    @PutMapping("/configuration")
    @PreAuthorize("hasRole('ADMIN')")
    public JsonNode updateConfiguration(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody JsonNode configuration) {
        return workspaceProjectService.updateConfiguration(workspaceId(jwt), configuration);
    }

    @PostMapping("/phases/{phase}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER')")
    public JsonNode runPhase(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String phase,
            @RequestBody(required = false) PhaseRunRequest request) {
        PhaseRunRequest details = request == null ? new PhaseRunRequest("", "") : request;
        return workspaceProjectService.runPhase(
                workspaceId(jwt), phase, details.description(), details.stakeholderNotes());
    }

    @PostMapping("/phases/run-all")
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER')")
    public JsonNode runAllPhases(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody(required = false) PhaseRunRequest request) {
        PhaseRunRequest details = request == null ? new PhaseRunRequest("", "") : request;
        return workspaceProjectService.runAllPhases(
                workspaceId(jwt), details.description(), details.stakeholderNotes());
    }

    @GetMapping("/export/{format}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER')")
    public ResponseEntity<byte[]> export(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String format) {
        JsonNode project = workspaceProjectService.getProjectForExport(workspaceId(jwt));
        String content;
        String filename;
        MediaType mediaType;
        switch (format) {
            case "markdown" -> {
                content = markdown(project);
                filename = "rational-ai-project.md";
                mediaType = MediaType.parseMediaType("text/markdown");
            }
            case "html" -> {
                content = html(project);
                filename = "rational-ai-project.html";
                mediaType = MediaType.TEXT_HTML;
            }
            case "diagrams" -> {
                content = diagrams(project);
                filename = "rational-ai-diagrams.mmd";
                mediaType = MediaType.TEXT_PLAIN;
            }
            default -> throw new ResponseStatusException(BAD_REQUEST, "Export format must be markdown, html, or diagrams.");
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(content.getBytes(StandardCharsets.UTF_8));
    }

    private static UUID workspaceId(Jwt jwt) {
        if (jwt == null || jwt.getClaimAsString("workspaceId") == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Authenticated token has no workspace.");
        }
        return UUID.fromString(jwt.getClaimAsString("workspaceId"));
    }

    private static String markdown(JsonNode project) {
        StringBuilder output = new StringBuilder("# ").append(project.path("name").asText("Untitled"))
                .append("\n\n").append(project.path("description").asText()).append("\n");
        for (String section : new String[]{"requirements", "roles", "architecture", "development", "deployment", "schedule"}) {
            output.append("\n## ").append(section.substring(0, 1).toUpperCase()).append(section.substring(1))
                    .append("\n\n```json\n").append(project.path(section).toPrettyString()).append("\n```\n");
        }
        return output.toString();
    }

    private static String html(JsonNode project) {
        return """
                <!doctype html><html lang="en"><meta charset="utf-8">
                <title>%s</title><body><h1>%s</h1><p>%s</p><pre>%s</pre></body></html>
                """.formatted(escape(project.path("name").asText("Untitled")),
                escape(project.path("name").asText("Untitled")),
                escape(project.path("description").asText()),
                escape(project.toPrettyString()));
    }

    private static String diagrams(JsonNode project) {
        StringBuilder output = new StringBuilder();
        JsonNode diagrams = project.path("architecture").path("diagrams");
        for (JsonNode diagram : diagrams) {
            output.append("%% ").append(diagram.path("title").asText("Diagram")).append("\n")
                    .append(diagram.path("mermaid_code").asText()).append("\n\n");
        }
        return output.toString();
    }

    private static String escape(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }

    public record CreateProjectRequest(String name, String description) {}
    public record PhaseRunRequest(String description, String stakeholderNotes) {}
}
