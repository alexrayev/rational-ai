package com.rationalai.workspace;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.rationalai.audit.AuditLogService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class WorkspaceProjectService {
    private static final List<String> PHASES =
            List.of("requirements", "roles", "architecture", "development", "deployment", "schedule");

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final ProjectAiService projectAiService;
    private final AuditLogService auditLogService;
    private final String modelName;

    public WorkspaceProjectService(
            JdbcTemplate jdbc,
            ObjectMapper objectMapper,
            ProjectAiService projectAiService,
            AuditLogService auditLogService,
            @Value("${rationalai.litellm.model}") String modelName) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.projectAiService = projectAiService;
        this.auditLogService = auditLogService;
        this.modelName = modelName;
    }

    @Transactional
    public WorkspaceSnapshot getWorkspace(UUID workspaceId) {
        ensureWorkspace(workspaceId);
        List<WorkspaceSnapshot> rows = jdbc.query(
                "SELECT project_data::text, ai_config::text FROM workspace_project_state WHERE workspace_id = ?",
                (rs, rowNum) -> new WorkspaceSnapshot(
                        readJson(rs.getString("project_data")),
                        readJson(rs.getString("ai_config"))),
                workspaceId);
        return rows.getFirst();
    }

    @Transactional
    public JsonNode createProject(UUID workspaceId, String name, String description) {
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Project name is required.");
        }
        ensureWorkspace(workspaceId);
        if (getProject(workspaceId) != null) {
            throw new ResponseStatusException(CONFLICT, "A project already exists in this workspace.");
        }
        ObjectNode project = newProject(name.trim(), description == null ? "" : description.trim());
        saveProject(workspaceId, project);
        auditLogService.record(workspaceId, "Created project " + name.trim(), "PROJECT");
        return project;
    }

    @Transactional
    public JsonNode updateProject(UUID workspaceId, JsonNode project) {
        if (project == null || !project.isObject() || !project.path("name").isTextual()
                || project.path("name").asText().isBlank()) {
            throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Project must be an object with a non-empty name.");
        }
        if (getProject(workspaceId) == null) {
            throw new ResponseStatusException(NOT_FOUND, "Create a project before saving project data.");
        }
        ObjectNode updated = (ObjectNode) project.deepCopy();
        updated.put("updated_at", Instant.now().toString());
        saveProject(workspaceId, updated);
        auditLogService.record(workspaceId, "Updated project " + updated.path("name").asText(), "PROJECT");
        return updated;
    }

    @Transactional
    public JsonNode updateConfiguration(UUID workspaceId, JsonNode configuration) {
        if (configuration == null || !configuration.isObject()) {
            throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Configuration must be a JSON object.");
        }
        double temperature = configuration.path("temperature").asDouble(0.7);
        int maxTokens = configuration.path("maxTokens").asInt(4096);
        if (temperature < 0 || temperature > 2 || maxTokens < 256 || maxTokens > 32768) {
            throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Temperature must be 0–2 and maxTokens 256–32768.");
        }
        ObjectNode normalized = objectMapper.createObjectNode()
                .put("provider", "Managed LiteLLM")
                .put("model", modelName)
                .put("temperature", temperature)
                .put("maxTokens", maxTokens)
                .put("baseUrl", "Managed by the gateway");
        ensureWorkspace(workspaceId);
        jdbc.update(
                "UPDATE workspace_project_state SET ai_config = ?::jsonb, updated_at = NOW() WHERE workspace_id = ?",
                writeJson(normalized), workspaceId);
        auditLogService.record(workspaceId, "Updated AI configuration", "CONFIGURATION");
        return normalized;
    }

    public JsonNode runPhase(
            UUID workspaceId, String phase, String description, String stakeholderNotes) {
        if (!PHASES.contains(phase)) {
            throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Unknown lifecycle phase: " + phase);
        }
        JsonNode existing = getProject(workspaceId);
        if (existing == null) {
            throw new ResponseStatusException(CONFLICT, "Create a project before running lifecycle phases.");
        }
        JsonNode config = getWorkspace(workspaceId).configuration();
        JsonNode section = projectAiService.generateSection(
                phase, existing, description, stakeholderNotes, workspaceId.toString(),
                config.path("temperature").asDouble(0.7), config.path("maxTokens").asInt(4096));
        ObjectNode updated = (ObjectNode) existing.deepCopy();
        updated.set(phase, section);
        updated.put("updated_at", Instant.now().toString());
        saveProject(workspaceId, updated);
        auditLogService.record(workspaceId, "Ran " + phase + " phase", phase.toUpperCase());
        return updated;
    }

    public JsonNode runAllPhases(UUID workspaceId, String description, String stakeholderNotes) {
        JsonNode project = getProject(workspaceId);
        if (project == null) {
            throw new ResponseStatusException(CONFLICT, "Create a project before running lifecycle phases.");
        }
        for (String phase : PHASES) {
            project = runPhase(workspaceId, phase, description, stakeholderNotes);
        }
        return project;
    }

    @Transactional(readOnly = true)
    public JsonNode getProjectForExport(UUID workspaceId) {
        JsonNode project = getProject(workspaceId);
        if (project == null) {
            throw new ResponseStatusException(NOT_FOUND, "No project is available to export.");
        }
        return project;
    }

    private void ensureWorkspace(UUID workspaceId) {
        ObjectNode defaults = objectMapper.createObjectNode()
                .put("provider", "Managed LiteLLM")
                .put("model", modelName)
                .put("temperature", 0.7)
                .put("maxTokens", 4096)
                .put("baseUrl", "Managed by the gateway");
        jdbc.update(
                """
                INSERT INTO workspace_project_state (workspace_id, project_data, ai_config)
                VALUES (?, NULL, ?::jsonb)
                ON CONFLICT (workspace_id) DO NOTHING
                """,
                workspaceId, writeJson(defaults));
    }

    private JsonNode getProject(UUID workspaceId) {
        List<String> rows = jdbc.query(
                "SELECT project_data::text FROM workspace_project_state WHERE workspace_id = ?",
                (rs, rowNum) -> rs.getString(1),
                workspaceId);
        return rows.isEmpty() ? null : readJson(rows.getFirst());
    }

    private void saveProject(UUID workspaceId, JsonNode project) {
        ensureWorkspace(workspaceId);
        jdbc.update(
                "UPDATE workspace_project_state SET project_data = ?::jsonb, updated_at = NOW() WHERE workspace_id = ?",
                writeJson(project), workspaceId);
    }

    private ObjectNode newProject(String name, String description) {
        ObjectNode project = objectMapper.createObjectNode()
                .put("name", name)
                .put("description", description)
                .put("version", "0.1.0")
                .put("created_at", Instant.now().toString())
                .put("updated_at", Instant.now().toString());
        ObjectNode requirements = objectMapper.createObjectNode();
        requirements.putArray("requirements");
        requirements.putArray("use_cases");
        requirements.put("stakeholder_notes", "");
        requirements.put("ai_summary", "");
        requirements.put("status", "not_started");
        project.set("requirements", requirements);

        ObjectNode roles = objectMapper.createObjectNode();
        roles.putArray("members");
        roles.putObject("raci_matrix");
        roles.put("ai_recommendations", "");
        project.set("roles", roles);

        ObjectNode architecture = objectMapper.createObjectNode();
        architecture.putArray("components");
        architecture.putArray("diagrams");
        architecture.putArray("decisions");
        architecture.putObject("tech_stack");
        architecture.put("ai_analysis", "");
        architecture.put("status", "not_started");
        project.set("architecture", architecture);

        ObjectNode development = objectMapper.createObjectNode();
        development.putArray("tasks");
        development.putArray("modules");
        development.put("coding_standards", "");
        development.put("branching_strategy", "");
        development.put("ai_suggestions", "");
        development.put("status", "not_started");
        project.set("development", development);

        ObjectNode deployment = objectMapper.createObjectNode();
        deployment.putArray("environments");
        deployment.putArray("pipeline_steps");
        deployment.put("infrastructure_as_code", "");
        deployment.putObject("monitoring");
        deployment.put("ai_suggestions", "");
        deployment.put("status", "not_started");
        project.set("deployment", deployment);

        ObjectNode schedule = objectMapper.createObjectNode();
        schedule.putArray("milestones");
        schedule.putArray("sprints");
        schedule.put("estimated_duration_weeks", 0);
        schedule.put("ai_schedule", "");
        schedule.put("status", "not_started");
        project.set("schedule", schedule);
        project.putObject("metadata");
        return project;
    }

    private JsonNode readJson(String value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.readTree(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored workspace JSON is invalid.", e);
        }
    }

    private String writeJson(JsonNode value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not serialize workspace data.", e);
        }
    }

    public record WorkspaceSnapshot(JsonNode project, JsonNode configuration) {}
}
