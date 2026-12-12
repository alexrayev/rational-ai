package io.rationalai.persistence;

import io.rationalai.security.TenantContext;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Binds the verified ScopedValue<TenantContext> tenantId to the active PostgreSQL
 * transaction via SET LOCAL so Row-Level Security (RLS) policies enforce isolation
 * at the database engine layer.
 */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class TenantRlsAspect {

    @PersistenceContext
    private EntityManager entityManager;

    @Before("@annotation(org.springframework.transaction.annotation.Transactional) || " +
            "@within(org.springframework.transaction.annotation.Transactional)")
    public void applyTenantRlsContext() {
        TenantContext ctx = TenantContext.requireCurrent();
        entityManager.createNativeQuery("SELECT set_config('app.current_tenant', :tenantId, true)")
                .setParameter("tenantId", ctx.tenantId().toString())
                .getSingleResult();
    }
}

/* ============================================================================
 * SQL Migration: V1__init_multi_tenant_rls.sql
 * ============================================================================
 * CREATE TABLE projects (
 *     id UUID PRIMARY KEY,
 *     tenant_id UUID NOT NULL,
 *     created_by UUID NOT NULL,
 *     name VARCHAR(255) NOT NULL,
 *     description TEXT NOT NULL,
 *     architecture_json JSONB,
 *     version INT NOT NULL DEFAULT 1,
 *     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 * );
 *
 * ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE projects FORCE ROW LEVEL SECURITY;
 *
 * CREATE POLICY tenant_isolation_policy ON projects
 *     USING (tenant_id = current_setting('app.current_tenant')::uuid)
 *     WITH CHECK (tenant_id = current_setting('app.current_tenant')::uuid);
 * ============================================================================ */

/* ============================================================================
 * ProjectOrchestrator.java (JDK 21 StructuredTaskScope + Spring AI ChatClient)
 * ============================================================================
 * package io.rationalai.orchestration;
 *
 * import io.rationalai.security.TenantContext;
 * import org.springframework.ai.chat.client.ChatClient;
 * import org.springframework.ai.document.Document;
 * import org.springframework.ai.vectorstore.SearchRequest;
 * import org.springframework.ai.vectorstore.VectorStore;
 * import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
 * import org.springframework.stereotype.Service;
 * import org.springframework.transaction.annotation.Transactional;
 * import java.util.List;
 * import java.util.UUID;
 * import java.util.concurrent.StructuredTaskScope;
 *
 * @Service
 * public class ProjectOrchestrator {
 *     private final ChatClient chatClient;
 *     private final VectorStore vectorStore;
 *
 *     public ProjectOrchestrator(ChatClient.Builder builder, VectorStore vectorStore) {
 *         this.chatClient = builder.build();
 *         this.vectorStore = vectorStore;
 *     }
 *
 *     public record ArchitectureResult(String summary, List<String> components, String copilotRulesMarkdown) {}
 *
 *     @Transactional
 *     public ArchitectureResult runArchitectureAndIdeRulesPhase(UUID projectId, String projectDescription) throws Exception {
 *         TenantContext ctx = TenantContext.requireCurrent(); // Inherited automatically by child Virtual Threads
 *
 *         try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
 *             // Subtask 1: Pre-filtered Hybrid RAG query (enforces tenant_id BEFORE vector similarity scan)
 *             var standardsTask = scope.fork(() -> {
 *                 var filter = new FilterExpressionBuilder().eq("tenant_id", ctx.tenantId().toString()).build();
 *                 return vectorStore.similaritySearch(
 *                     SearchRequest.builder().query(projectDescription).topK(5).filterExpression(filter).build()
 *                 );
 *             });
 *
 *             scope.join().throwIfFailed();
 *             List<Document> orgStandards = standardsTask.get();
 *
 *             // Synthesize Architecture + .github/copilot-instructions.md mapped directly to Java 21 Record
 *             return chatClient.prompt()
 *                 .system("You are Rational AI Architecture Agent. Ground all decisions in the provided org standards.")
 *                 .user(u -> u.text("Project: {desc}\nOrg Standards: {standards}")
 *                             .param("desc", projectDescription)
 *                             .param("standards", orgStandards.toString()))
 *                 .call()
 *                 .entity(ArchitectureResult.class);
 *         }
 *     }
 * }
 * ============================================================================ */

/* ============================================================================
 * RationalAiMcpTools.java (Confused-Deputy-Safe Spring AI @McpTool Server)
 * ============================================================================
 * package io.rationalai.mcp;
 *
 * import io.rationalai.security.TenantContext;
 * import org.springframework.ai.tool.annotation.Tool;
 * import org.springframework.ai.tool.annotation.ToolParam;
 * import org.springframework.security.access.prepost.PreAuthorize;
 * import org.springframework.stereotype.Component;
 * import java.util.UUID;
 *
 * @Component
 * public class RationalAiMcpTools {
 *
 *     // CRITICAL SECURITY INVARIANT: Never expose tenantId or userId as LLM tool parameters.
 *     // Identity is extracted strictly from the verified ScopedValue<TenantContext> carrier.
 *     @PreAuthorize("hasAuthority('SCOPE_projects:write')")
 *     @Tool(description = "Creates a draft Pull Request with generated code scaffolds and .github/copilot-instructions.md")
 *     public String draftScaffoldPullRequest(
 *             @ToolParam(description = "Target project UUID") UUID projectId,
 *             @ToolParam(description = "Branch name for generated scaffold") String branchName
 *     ) {
 *         TenantContext ctx = TenantContext.requireCurrent();
 *         String approvalToken = UUID.randomUUID().toString();
 *         // Persist pending draft scoped to ctx.tenantId() and ctx.userId(); require human confirmation to commit
 *         return "DRAFT_PR_READY|tenant=" + ctx.tenantId() + "|project=" + projectId + "|approvalToken=" + approvalToken;
 *     }
 * }
 * ============================================================================ */
