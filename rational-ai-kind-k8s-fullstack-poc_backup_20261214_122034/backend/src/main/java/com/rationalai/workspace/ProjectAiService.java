package com.rationalai.workspace;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rationalai.gateway.service.TenantKeyService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;

@Service
public class ProjectAiService {
    private final RestClient restClient;
    private final TenantKeyService tenantKeyService;
    private final ObjectMapper objectMapper;
    private final String modelName;

    public ProjectAiService(
            @Value("${rationalai.litellm.base-url}") String litellmBaseUrl,
            @Value("${rationalai.litellm.model}") String modelName,
            TenantKeyService tenantKeyService,
            ObjectMapper objectMapper) {
        this.restClient = RestClient.builder().baseUrl(litellmBaseUrl).build();
        this.modelName = modelName;
        this.tenantKeyService = tenantKeyService;
        this.objectMapper = objectMapper;
    }

    public JsonNode generateSection(
            String phase,
            JsonNode project,
            String description,
            String stakeholderNotes,
            String workspaceId,
            double temperature,
            int maxTokens) {
        String section = sectionFor(phase);
        String tenantKey = tenantKeyService.getOrProvisionTenantVirtualKey(workspaceId);
        String prompt = """
                Generate the %s section for this Rational AI software lifecycle project.
                Use the project data and any additional context below. Return only valid JSON:
                an object with a top-level "%s" object. Do not wrap it in Markdown.
                Keep every collection as an array or object, even when empty. Use concise,
                actionable engineering content and preserve existing project context.

                Project JSON:
                %s

                Additional context:
                %s

                Stakeholder notes:
                %s
                """.formatted(section, section, project.toPrettyString(),
                nullToEmpty(description), nullToEmpty(stakeholderNotes));

        JsonNode response;
        try {
            response = restClient.post()
                    .uri("/v1/chat/completions")
                    .header("Authorization", "Bearer " + tenantKey)
                    .header("X-Tenant-ID", workspaceId)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "model", modelName,
                            "messages", List.of(
                                    Map.of("role", "system", "content", "You generate software lifecycle artifacts as strict JSON."),
                                    Map.of("role", "user", "content", prompt)),
                            "temperature", temperature,
                            "max_tokens", maxTokens))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException e) {
            throw new ResponseStatusException(
                    BAD_GATEWAY, "AI gateway returned HTTP " + e.getStatusCode().value() + ".", e);
        } catch (ResourceAccessException e) {
            throw new ResponseStatusException(BAD_GATEWAY, "Could not connect to the AI gateway.", e);
        }

        JsonNode content = response == null ? null : response.path("choices").path(0).path("message").path("content");
        if (content == null || !content.isTextual()) {
            throw new ResponseStatusException(BAD_GATEWAY, "AI provider returned no text for the requested phase.");
        }

        return parseSection(section, content.asText());
    }

    private JsonNode parseSection(String section, String content) {
        int firstBrace = content.indexOf('{');
        int lastBrace = content.lastIndexOf('}');
        if (firstBrace < 0 || lastBrace <= firstBrace) {
            throw new ResponseStatusException(BAD_GATEWAY, "AI provider did not return a JSON object.");
        }
        try {
            JsonNode result = objectMapper.readTree(content.substring(firstBrace, lastBrace + 1));
            JsonNode value = result.has(section) ? result.get(section) : result;
            if (value == null || !value.isObject()) {
                throw new ResponseStatusException(BAD_GATEWAY, "AI provider returned an invalid " + section + " section.");
            }
            return value;
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(BAD_GATEWAY, "AI provider returned invalid JSON for " + section + ".", e);
        }
    }

    private static String sectionFor(String phase) {
        return switch (phase) {
            case "requirements" -> "requirements";
            case "roles" -> "roles";
            case "architecture" -> "architecture";
            case "development" -> "development";
            case "deployment" -> "deployment";
            case "schedule" -> "schedule";
            default -> throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Unknown lifecycle phase: " + phase);
        };
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
