package com.rationalai.gateway.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rationalai.gateway.security.TenantContext;
import com.rationalai.gateway.service.TenantKeyService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ChatController {

    private final TenantKeyService tenantKeyService;
    private final RestClient restClient;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    private final String litellmBaseUrl;
    private final String modelName;

    public ChatController(
            TenantKeyService tenantKeyService,
            ObjectMapper objectMapper,
            @Value("${rationalai.litellm.base-url}") String litellmBaseUrl,
            @Value("${rationalai.litellm.model}") String modelName) {
        this.tenantKeyService = tenantKeyService;
        this.objectMapper = objectMapper;
        this.litellmBaseUrl = litellmBaseUrl;
        this.modelName = modelName;
        this.restClient = RestClient.builder().baseUrl(litellmBaseUrl).build();
        this.httpClient = HttpClient.newHttpClient();
    }

    @PostMapping("/chat")
    public Map<String, Object> chat(@RequestBody Map<String, String> body) {
        String tenantId = TenantContext.getTenantId();
        String prompt = body.getOrDefault("prompt", "Hello");
        String tenantVirtualKey = tenantKeyService.getOrProvisionTenantVirtualKey(tenantId);

        Map<String, Object> payload = Map.of(
                "model", modelName,
                "messages", List.of(Map.of("role", "user", "content", prompt)),
                "user", tenantId
        );

        @SuppressWarnings("unchecked")
        Map<String, Object> llmResponse = restClient.post()
                .uri("/v1/chat/completions")
                .header("Authorization", "Bearer " + tenantVirtualKey)
                .header("X-Tenant-ID", tenantId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .body(Map.class);

        String answer = "No response";
        if (llmResponse != null && llmResponse.get("choices") instanceof List<?> choices && !choices.isEmpty()) {
            Map<?, ?> first = (Map<?, ?>) choices.get(0);
            Map<?, ?> message = (Map<?, ?>) first.get("message");
            answer = String.valueOf(message.get("content"));
        }

        tenantKeyService.persistChatMessage(tenantId, prompt, answer);

        return Map.of(
                "tenantId", tenantId,
                "model", modelName,
                "prompt", prompt,
                "response", answer
        );
    }

    @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamChat(@RequestBody Map<String, String> body) {
        String tenantId = TenantContext.getTenantId();
        String prompt = body.getOrDefault("prompt", "Hello");
        String tenantVirtualKey = tenantKeyService.getOrProvisionTenantVirtualKey(tenantId);

        SseEmitter emitter = new SseEmitter(300_000L);

        Thread.startVirtualThread(() -> {
            StringBuilder fullResponse = new StringBuilder();
            try {
                Map<String, Object> payload = Map.of(
                        "model", modelName,
                        "messages", List.of(Map.of("role", "user", "content", prompt)),
                        "stream", true,
                        "user", tenantId
                );
                String jsonBody = objectMapper.writeValueAsString(payload);

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(litellmBaseUrl + "/v1/chat/completions"))
                        .header("Authorization", "Bearer " + tenantVirtualKey)
                        .header("X-Tenant-ID", tenantId)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                        .build();

                HttpResponse<java.io.InputStream> response = httpClient.send(
                        request, HttpResponse.BodyHandlers.ofInputStream()
                );

                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        if (!line.startsWith("data:")) {
                            continue;
                        }
                        String data = line.substring(5).trim();
                        if ("[DONE]".equals(data)) {
                            emitter.send(SseEmitter.event().data("[DONE]"));
                            break;
                        }
                        JsonNode root = objectMapper.readTree(data);
                        JsonNode delta = root.path("choices").path(0).path("delta").path("content");
                        if (!delta.isMissingNode() && !delta.isNull()) {
                            String token = delta.asText();
                            fullResponse.append(token);
                            emitter.send(SseEmitter.event().data(Map.of("token", token)));
                        }
                    }
                }

                String finalAnswer = fullResponse.isEmpty() ? "(empty response)" : fullResponse.toString();
                tenantKeyService.persistChatMessage(tenantId, prompt, finalAnswer);
                emitter.complete();
            } catch (Exception ex) {
                emitter.completeWithError(ex);
            }
        });

        return emitter;
    }

    @GetMapping("/history")
    public List<Map<String, Object>> history() {
        return tenantKeyService.getTenantHistory(TenantContext.getTenantId());
    }

    @GetMapping("/tenant/key-info")
    public Map<String, Object> keyInfo() {
        return tenantKeyService.getTenantKeyMetadata(TenantContext.getTenantId());
    }
}
