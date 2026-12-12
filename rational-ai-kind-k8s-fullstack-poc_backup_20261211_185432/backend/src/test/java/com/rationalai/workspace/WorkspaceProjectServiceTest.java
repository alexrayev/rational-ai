package com.rationalai.workspace;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rationalai.audit.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class WorkspaceProjectServiceTest {
    private JdbcTemplate jdbc;
    private WorkspaceProjectService service;

    @BeforeEach
    void setUp() {
        jdbc = mock(JdbcTemplate.class);
        service = new WorkspaceProjectService(
                jdbc, new ObjectMapper(), mock(ProjectAiService.class), mock(AuditLogService.class), "test-model");
        when(jdbc.update(anyString(), any(Object[].class))).thenReturn(1);
    }

    @Test
    void configurationPersistsOnlySupportedGenerationSettings() throws Exception {
        var input = new ObjectMapper().readTree("""
                {"temperature":0.3,"maxTokens":2048,"apiKey":"must-not-be-persisted","model":"user-model"}
                """);

        var result = service.updateConfiguration(UUID.randomUUID(), input);

        assertEquals(0.3, result.path("temperature").asDouble());
        assertEquals(2048, result.path("maxTokens").asInt());
        assertEquals("test-model", result.path("model").asText());
        assertFalse(result.has("apiKey"));
        verify(jdbc, times(2)).update(anyString(), any(Object[].class));
    }

    @Test
    void configurationRejectsOutOfRangeValuesBeforeWriting() throws Exception {
        var input = new ObjectMapper().readTree("""
                {"temperature":2.1,"maxTokens":2048}
                """);

        var error = assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(UUID.randomUUID(), input));

        assertEquals(400, error.getStatusCode().value());
        verifyNoInteractions(jdbc);
    }
}
