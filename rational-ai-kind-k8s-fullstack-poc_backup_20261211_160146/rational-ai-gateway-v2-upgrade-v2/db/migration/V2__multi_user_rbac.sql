-- PostgreSQL V2 Multi-User & Workspace Schema Migration (JDBC / Flyway)
CREATE TABLE IF NOT EXISTS workspaces (
    id UUID PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    title VARCHAR(120),
    email VARCHAR(180) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(32) NOT NULL CHECK (role IN ('ADMIN', 'ARCHITECT', 'DEVELOPER', 'VIEWER')),
    invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action_summary VARCHAR(255) NOT NULL,
    entity_type VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'projects') THEN
        ALTER TABLE projects ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES workspaces(id);
        ALTER TABLE projects ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES users(id);
    END IF;
END $$;

INSERT INTO workspaces (id, name)
VALUES ('11111111-1111-1111-1111-111111111111', 'Acme Corp Enterprise')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, full_name, title, email, password_hash, status)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    'Sarah Jenkins',
    'Admin',
    's.jenkins@acme.com',
    '$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5L2b2bH8hZ2kY8v7E8K1H1qG7b8yG',
    'ACTIVE'
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO workspace_members (workspace_id, user_id, role)
VALUES ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'ADMIN')
ON CONFLICT DO NOTHING;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'projects') THEN
        UPDATE projects
        SET workspace_id = '11111111-1111-1111-1111-111111111111',
            owner_id = '22222222-2222-2222-2222-222222222222'
        WHERE workspace_id IS NULL;
    END IF;
END $$;
