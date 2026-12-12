package com.rationalai.gateway.service;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TenantKeyServiceTest {

    @Test
    void createsLiteLlmTeamBeforeGeneratingTenantKey() throws Exception {
        var requests = new CopyOnWriteArrayList<String>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            requests.add(path);
            exchange.getRequestBody().readAllBytes();
            int status = path.equals("/team/info") ? 404 : 200;
            String response = path.equals("/key/generate")
                    ? "{\"key\":\"sk-test-tenant-key\"}"
                    : "{\"team_id\":\"11111111-1111-1111-1111-111111111111\"}";
            byte[] body = response.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            try (var output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.start();

        try {
            String tenantId = "11111111-1111-1111-1111-111111111111";
            JdbcTemplate jdbc = mock(JdbcTemplate.class);
            when(jdbc.queryForList(anyString(), eq(String.class), any(Object[].class))).thenReturn(List.of());
            when(jdbc.update(anyString(), any(Object[].class))).thenReturn(1);
            var service = new TenantKeyService(
                    jdbc, "http://127.0.0.1:" + server.getAddress().getPort(),
                    "test-master-key", "qwen2.5-14b", 25.0, 60);

            String key = service.getOrProvisionTenantVirtualKey(tenantId);

            assertEquals("sk-test-tenant-key", key);
            assertEquals(List.of("/team/info", "/team/new", "/key/generate"), requests);
        } finally {
            server.stop(0);
        }
    }
}
