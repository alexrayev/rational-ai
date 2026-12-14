package com.rationalai.gateway.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

@Service
public class TenantKeyService {

    private final JdbcTemplate jdbcTemplate;
    private final RestClient restClient;
    private final String masterKey;
    private final String modelName;
    private final double defaultBudget;
    private final int defaultRpm;

    public TenantKeyService(
            JdbcTemplate jdbcTemplate,
            @Value("${rationalai.litellm.base-url}") String litellmBaseUrl,
            @Value("${rationalai.litellm.master-key}") String masterKey,
            @Value("${rationalai.litellm.model}") String modelName,
            @Value("${rationalai.litellm.default-tenant-budget:25.0}") double defaultBudget,
            @Value("${rationalai.litellm.default-tenant-rpm:60}") int defaultRpm) {
        this.jdbcTemplate = jdbcTemplate;
        this.restClient = RestClient.builder().baseUrl(litellmBaseUrl).build();
        this.masterKey = masterKey;
        this.modelName = modelName;
        this.defaultBudget = defaultBudget;
        this.defaultRpm = defaultRpm;
    }

    public void applyRlsContext(String tenantId) {
        jdbcTemplate.execute("SELECT set_config('app.current_tenant', '" + tenantId.replace("'", "''") + "', true)");
    }

    @Transactional
    public String getOrProvisionTenantVirtualKey(String tenantId) {
        applyRlsContext(tenantId);
        ensureTeam(tenantId);

        List<String> existing = jdbcTemplate.queryForList(
                "SELECT virtual_key FROM tenant_llm_keys WHERE tenant_id = ?",
                String.class,
                tenantId
        );
        if (!existing.isEmpty() && existing.get(0) != null && !existing.get(0).isBlank()) {
            return existing.get(0);
        }

        Map<String, Object> requestBody = Map.of(
                "team_id", tenantId,
                "key_alias", tenantId + "-dynamic-key",
                "max_budget", defaultBudget,
                "rpm_limit", defaultRpm,
                "models", List.of(modelName)
        );

        @SuppressWarnings("unchecked")
        Map<String, Object> response = restClient.post()
                .uri("/key/generate")
                .header("Authorization", "Bearer " + masterKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .body(Map.class);

        if (response == null || response.get("key") == null) {
            throw new IllegalStateException("Failed to provision LiteLLM virtual key for tenant: " + tenantId);
        }

        String generatedKey = String.valueOf(response.get("key"));
        jdbcTemplate.update(
                "INSERT INTO tenant_llm_keys (tenant_id, virtual_key, max_budget, rpm_limit) VALUES (?, ?, ?, ?) " +
                "ON CONFLICT (tenant_id) DO UPDATE SET virtual_key = EXCLUDED.virtual_key",
                tenantId, generatedKey, defaultBudget, defaultRpm
        );
        return generatedKey;
    }

    private void ensureTeam(String tenantId) {
        try {
            restClient.get()
                    .uri("/team/info?team_id={teamId}&include_members=false", tenantId)
                    .header("Authorization", "Bearer " + masterKey)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() != 404) {
                throw e;
            }
            restClient.post()
                    .uri("/team/new")
                    .header("Authorization", "Bearer " + masterKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "team_id", tenantId,
                            "team_alias", "rational-ai-" + tenantId,
                            "models", List.of(modelName),
                            "max_budget", defaultBudget,
                            "rpm_limit", defaultRpm))
                    .retrieve()
                    .toBodilessEntity();
        }
    }

    @Transactional
    public Map<String, Object> getTenantKeyMetadata(String tenantId) {
        String key = getOrProvisionTenantVirtualKey(tenantId);
        applyRlsContext(tenantId);
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT tenant_id, max_budget, rpm_limit, created_at FROM tenant_llm_keys WHERE tenant_id = ?",
                tenantId
        );
        String masked = key.length() > 10 ? key.substring(0, 7) + "..." + key.substring(key.length() - 4) : "sk-***";
        return Map.of(
                "tenantId", row.get("tenant_id"),
                "maskedKey", masked,
                "maxBudget", row.get("max_budget"),
                "rpmLimit", row.get("rpm_limit"),
                "createdAt", String.valueOf(row.get("created_at"))
        );
    }

    @Transactional
    public void persistChatMessage(String tenantId, String prompt, String response) {
        applyRlsContext(tenantId);
        jdbcTemplate.update(
                "INSERT INTO chat_messages (tenant_id, prompt, response) VALUES (?, ?, ?)",
                tenantId, prompt, response
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTenantHistory(String tenantId) {
        applyRlsContext(tenantId);
        return jdbcTemplate.queryForList(
                "SELECT id, tenant_id, prompt, response, created_at FROM chat_messages ORDER BY created_at DESC LIMIT 25"
        );
    }
}
