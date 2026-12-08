-- M9: YARVO Platform Administration (Isolated Internal Console)

-- 1. Platform Memberships (strictly platform-scoped roles)
CREATE TABLE platform_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE platform_memberships ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION enforce_platform_role_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_scope TEXT;
BEGIN
    SELECT scope INTO v_scope FROM roles WHERE id = NEW.role_id;
    IF v_scope IS DISTINCT FROM 'platform' THEN
        RAISE EXCEPTION 'Platform membership requires a platform-scoped role';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_platform_memberships_scope
    BEFORE INSERT OR UPDATE ON platform_memberships
    FOR EACH ROW EXECUTE FUNCTION enforce_platform_role_scope();

CREATE POLICY platform_memberships_self ON platform_memberships
    FOR SELECT USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION is_platform_operator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM platform_memberships pm
        JOIN roles r ON r.id = pm.role_id
        WHERE pm.user_id = auth.uid()
          AND pm.status = 'active'
          AND r.scope = 'platform'
    );
$$;

-- 2. Support Tickets (tenant-scoped)
CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_tenant ON support_tickets (tenant_id, status, created_at DESC);
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY support_tickets_tenant_or_platform ON support_tickets
    FOR SELECT USING (
        tenant_id IN (SELECT current_tenant_ids())
        OR is_platform_operator()
    );

CREATE POLICY support_tickets_tenant_insert ON support_tickets
    FOR INSERT WITH CHECK (tenant_id IN (SELECT current_tenant_ids()));

-- 3. Time-boxed Break-Glass Access Log (required before any platform PHI inspection)
CREATE TABLE platform_break_glass_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID NOT NULL REFERENCES auth.users(id),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 10),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_break_glass_tenant ON platform_break_glass_logs (tenant_id, expires_at DESC);
ALTER TABLE platform_break_glass_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY break_glass_select_platform ON platform_break_glass_logs
    FOR SELECT USING (is_platform_operator());
CREATE POLICY break_glass_insert_platform ON platform_break_glass_logs
    FOR INSERT WITH CHECK (is_platform_operator() AND actor_user_id = auth.uid());
