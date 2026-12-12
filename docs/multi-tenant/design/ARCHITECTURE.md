# Rational AI Enterprise — Multi-Tenant Architecture (`ARCHITECTURE.md`)

> **Cloud-Native Multi-Tenant AI Software Engineering Lifecycle Platform**  
> Re-architecting `alexrayev/rational-ai` from a local single-user Python CLI POC into an enterprise **Java 21+ / Spring Boot 3.4+ / React** platform powered by Project Loom Virtual Threads, `ScopedValue` tenant isolation, Hibernate/JPA + PostgreSQL 17 RLS, Spring AI Advisors, JWT-bound MCP Tools, and Kubernetes/Terraform IaC.

---

## 1. Executive Summary & Architectural Evolution

In v0.1.0, **Rational AI** operated as a local Typer CLI orchestrating six sequential lifecycle agents (`Requirements`, `Roles`, `Architecture`, `Development`, `Deployment`, `Schedule`) backed by local `.rai/*.yaml` files. To serve thousands of enterprise engineering organizations safely, the platform is re-architected around one core invariant:

> **Core Security Principle:** *Treat LLMs and autonomous lifecycle agents as untrusted reasoning engines wrapped inside deterministic security boundaries. Never allow an LLM to generate or supply `tenant_id` or `user_id` parameters; inject identity deterministically from verified OAuth2/OIDC JWT tokens at the gateway, `ScopedValue` carrier, Hibernate/PostgreSQL RLS layer, vector store, and MCP tool server.*

| Capability Layer | Python POC v0.1.0 (Baseline) | Java 21 / Spring Boot 3.4+ Enterprise (Target) |
| :--- | :--- | :--- |
| **Concurrency & Runtime** | Single-threaded blocking Python CLI script | **JDK 21+ Virtual Threads** + `StructuredTaskScope` (10k+ concurrent SSE streams/pod without OS thread blocking) |
| **Tenant Context Propagation** | None (local OS filesystem user) | `ScopedValue<TenantContext>` bound in Spring Security Filter (immutable, zero `ThreadLocal` pool leaks) |
| **Persistence & SQL Engine** | Local `.rai/project.yaml` files | **Hibernate/JPA + PostgreSQL 17** (Forced Row-Level Security, WORM audit triggers, stored procedures & materialized views) |
| **AI Orchestration & RAG** | Direct OpenAI SDK + Pydantic v2 | **Spring AI** `ChatClient`, `CallAroundAdvisor` guardrails, pre-filtered `pgvector`/OpenSearch Hybrid RAG + ONNX reranker |
| **Enterprise Tooling & IDE** | Static Markdown/HTML/Mermaid export | **Spring AI MCP Server** (`@McpTool` + JWT) + automated `.github/copilot-instructions.md` & `.cursorrules` generation |
| **Cloud, IaC & Quality Gates** | Manual local execution | **Kubernetes + Terraform IaC**, hybrid private-VPC data-plane option, `Testcontainers` TDD, & CI/CD golden AI evals |

---

## 2. Scale Targets, SLOs & Virtual Thread Concurrency Math

* **Scale Target:** 5,000+ enterprise tenants; 500,000+ engineers; 100,000 DAU; peak burst load of **1,200 QPS** during sprint planning and release windows.
* **Latency & Availability SLOs:**
  * Time-To-First-Token (**TTFT**): `< 650 ms` via Spring `SseEmitter`.
  * Single lifecycle phase generation: `< 3.8 s` (p95).
  * Full 6-phase pipeline (`POST /api/v2/projects/{id}/full`): `< 28 s` (p95).
  * Availability: `99.95%` uptime with `Resilience4j` multi-provider circuit-breaker failover.
* **Why Virtual Threads Excel:** LLM completions, vector searches, and MCP HTTP calls spend **>95% of execution time waiting on network I/O**. JDK 21+ Virtual Threads (~1 KB stack vs. ~1 MB OS thread) multiplex thousands of concurrent SSE streams onto a small carrier pool. Carrier-thread pinning is eliminated by avoiding `synchronized` blocks around I/O (using `ReentrantLock` and `ScopedValue`).

---

## 3. Four-Plane Multi-Tenant System Architecture

```mermaid
graph TB
    subgraph PLANE1["1. Edge & Spring Security Plane"]
        CLIENT["Clients<br/><i>React SSE UI / IDE Plugin / Picocli CLI</i>"]
        GW["Spring Cloud Gateway<br/><i>OAuth2/OIDC + Bucket4j Redis Quotas</i>"]
        FILTER["TenantSecurityFilter<br/><i>Binds ScopedValue&lt;TenantContext&gt;</i>"]
    end

    subgraph PLANE2["2. Spring AI & Virtual Threads Plane (JDK 21+)"]
        IN_ADV["InputGuardrailAdvisor<br/><i>Prompt Injection + PII/Secret Mask</i>"]
        CACHE["Semantic Cache (Redis)<br/><i>Key: (tenantId, roleHash, queryEmb)</i>"]
        ORCH["ProjectOrchestrator (Virtual Threads)<br/><i>StructuredTaskScope Parallel Fan-Out</i>"]
        AGENTS["6 Spring AI Lifecycle Agents<br/><i>Req -> Roles -> Arch -> Dev (+IDE Rules) -> Deploy -> Sched</i>"]
        ROUTER["Spring AI ChatClient Router<br/><i>BYOK KMS Vault + Resilience4j CB</i>"]
        OUT_ADV["OutputGuardrailAdvisor<br/><i>Java Record BeanOutput + DLP Check</i>"]
    end

    subgraph PLANE3["3. Data & Spring MCP Tools Plane"]
        VEC["Hybrid Vector Store<br/><i>pgvector / OpenSearch (Pre-Filter ACL)</i>"]
        MCP["Spring AI MCP Server<br/><i>@McpTool + @PreAuthorize + JWT</i>"]
        DB["Hibernate/JPA + PostgreSQL 17<br/><i>Forced RLS + Triggers + Materialized Views</i>"]
    end

    subgraph PLANE4["4. Async Ingestion, Governance & Observability Plane"]
        KAFKA["Spring Kafka Ingestion<br/><i>Partitioned by tenantId + ACL Tagging</i>"]
        AUDIT["Immutable WORM Audit<br/><i>DB Triggers + S3 Object Lock</i>"]
        OTEL["Micrometer + OpenTelemetry<br/><i>VT Pinning, TTFT, Datadog/Grafana</i>"]
        EVAL["TDD & CI/CD Golden Eval Gate<br/><i>Testcontainers + Spring AI Evaluators</i>"]
    end

    CLIENT --> GW --> FILTER
    FILTER -->|"ScopedValue<TenantContext>"| IN_ADV
    IN_ADV --> CACHE
    IN_ADV --> ORCH
    CACHE -->|"Cache Miss"| ORCH
    ORCH --> AGENTS
    AGENTS --> ROUTER
    AGENTS --> OUT_ADV
    AGENTS -->|"Pre-Filtered RAG"| VEC
    AGENTS -->|"JWT-Bound MCP Call"| MCP
    MCP -->|"JPA RLS Transaction"| DB
    KAFKA -->|"Async Vector Upsert"| VEC
    ORCH -.-> AUDIT
    ORCH -.-> OTEL
```

### 3.1 Plane 1: Edge & Spring Security
* **Clients:** React SSE web workspace, VS Code/JetBrains extension, and GraalVM native `Picocli` CLI authenticated via OAuth2/OIDC Device Flow.
* **Spring Cloud Gateway + Bucket4j:** Enforces per-tenant QPS and tokens-per-minute (TPM) limits in Redis to prevent noisy-neighbor degradation.
* **TenantSecurityFilter:** Verifies JWT claims and binds an immutable `ScopedValue<TenantContext>` for the duration of the virtual thread request.

### 3.2 Plane 2: Spring AI & Virtual Threads
* **Structured Concurrency (`StructuredTaskScope`):** Forks concurrent virtual threads for hybrid RAG retrieval, historical ADR lookup, and MCP repository checks with automatic cancellation on failure.
* **Deterministic `CallAroundAdvisor` Chain:** Wraps every `ChatClient` call with prompt-injection/secret redaction on ingress and Java 21 `record` schema + DLP verification on egress.
* **Multi-Provider BYOK Gateway:** Resolves tenant-encrypted API keys from AWS KMS / HashiCorp Vault and fails over across LLM providers using `Resilience4j` circuit breakers.

### 3.3 Plane 3: Hibernate/JPA, PostgreSQL 17 & Spring MCP Tools
* **PostgreSQL 17 Forced RLS + Procedural SQL:** Every JPA transaction binds `SET LOCAL app.current_tenant = :tenantId` via Spring AOP. Database triggers write immutable WORM audit entries, and materialized views aggregate per-tenant token FinOps metrics.
* **JWT-Bound `@McpTool` Server:** Exposes GitHub/GitLab PR creation, Jira epic sync, and Terraform validation as typed MCP tools that extract identity solely from Spring Security's `@AuthenticationPrincipal Jwt`.

---

## 4. End-to-End Request Flow & Confused Deputy Prevention

```mermaid
sequenceDiagram
    participant Client as React / IDE / CLI
    participant Sec as TenantSecurityFilter (ScopedValue)
    participant Orch as ProjectOrchestrator (StructuredTaskScope)
    participant AI as Spring AI Advisors & Hybrid RAG
    participant DB as Hibernate/JPA & Postgres 17 (RLS)

    Client->>Sec: 1. POST /api/v2/projects/P9/development + OAuth2 JWT
    Sec->>Orch: 2. ScopedValue.where(TENANT_CTX, ctx).run(...)
    par Parallel Virtual Thread Fan-Out
        Orch->>AI: 3a. Fork VT-1: InputGuardrail + Pre-Filtered RAG (Org Standards)
        Orch->>DB: 3b. Fork VT-2: JPA Read Approved ADRs (SET LOCAL tenant_id)
    end
    AI-->>Orch: 4a. Join VT-1: Top-5 Standards + Citations (<80ms)
    DB-->>Orch: 4b. Join VT-2: Tenant Project State & ADRs
    Orch->>AI: 5. Synthesize Dev Tasks + .github/copilot-instructions.md + DLP Check
    Orch->>DB: 6. @Transactional JPA Save + DB Trigger Writes WORM Audit Log
    Orch-->>Client: 7. SseEmitter Streams Typed Artifacts, IDE Rules & Audit ID
```

* **Confused Deputy Prevention:** `@McpTool` schemas never expose `tenantId` or `userId` as LLM-supplied arguments. State-mutating external actions enforce a two-step `draft_*` preview followed by a human-approved `commit_*` call signed with a single-use token.
* **AI-Assisted Engineering Guardrails:** `DevelopmentAgent` generates tenant-specific `.github/copilot-instructions.md` and `.cursorrules` files directly from approved ADRs, embedding architectural standards into developers' IDE AI assistants.

---

## 5. Cloud-Native Kubernetes, Terraform IaC & Hybrid VPC Option

* **Kubernetes + KEDA Autoscaling:** Stateless Spring Boot pods scale on custom Micrometer Virtual Thread queue depth and LLM token throughput metrics.
* **Terraform Multi-Tenant Provisioning:** Declaratively provisions per-tenant KMS keys, S3 prefixes (`s3://rational-ai-artifacts/{tenantId}/`), and dedicated OpenSearch indices for large Enterprise tenants.
* **Hybrid / Private-Cloud Data Plane:** Enterprise customers with strict data-residency policies can deploy the Spring AI MCP Server and private `vLLM`/`Ollama` endpoints inside their own VPC over mTLS/PrivateLink.

---

## 6. Three-Tier TDD Strategy & Phased Migration Roadmap

| Tier / Phase | Tooling & Stack | Verification & Deliverable |
| :--- | :--- | :--- |
| **Tier 1: Fast Unit TDD** | JUnit 5, Mockito, ArchUnit | Verifies `ScopedValue` propagation, guardrail rules, Java `record` schemas, and zero `ThreadLocal` leaks. |
| **Tier 2: Integration TDD** | `Testcontainers` (Postgres 17, Kafka, Redis) | Proves cross-tenant SQL queries return 0 rows under forced RLS, tests DB audit triggers, and verifies Kafka idempotency. |
| **Tier 3: CI/CD AI Eval Gate** | `Spring AI Evaluators` + GitHub Actions | Runs 500+ golden test cases on every prompt/chunking PR; blocks rollout if Recall@5 < 92% or Faithfulness < 95%. |

1. **Phase 1 — Core Domain & RLS Persistence:** Port Pydantic models to Java 21 `record` types; deploy Spring Boot 3.4+ with Virtual Threads, `ScopedValue` filter, Hibernate/JPA, and PostgreSQL 17 RLS.
2. **Phase 2 — Spring AI Agents & LLM Gateway:** Migrate the 6 lifecycle agents to Spring AI `ChatClient` + `CallAroundAdvisor` guardrails, KMS BYOK, and Redis semantic caching.
3. **Phase 3 — Hybrid RAG, MCP Server & IDE Rules:** Launch `Spring Kafka` ingestion, pre-filtered hybrid vector search + ONNX reranking, JWT-bound `@McpTool` integrations, and `.github/copilot-instructions.md` generation.
4. **Phase 4 — React SSE UI, Hybrid VPC & FinOps:** Roll out the React SSE workspace, GraalVM native CLI, private-VPC MCP/vLLM option, and Terraform/ArgoCD multi-region automation.
