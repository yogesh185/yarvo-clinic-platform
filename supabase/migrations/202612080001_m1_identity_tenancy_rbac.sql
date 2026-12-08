-- M1: Identity, Tenancy, and RBAC
-- All timestamps are UTC timestamptz.
-- Every clinic-scoped table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (1:1 with auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT,
    avatar_url TEXT,
    mfa_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own ON profiles
    FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_update_own ON profiles
    FOR UPDATE USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- 2. Tenants
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    specialty TEXT CHECK (specialty IN ('dental', 'general_physician', 'physiotherapy')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'archived')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

-- 3. Branches (tenant-scoped, composite unique for tenant-consistent FKs)
CREATE TABLE branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_branches_tenant ON branches (tenant_id, status);
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;

-- 4. Tenant Memberships
CREATE TABLE tenant_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended', 'revoked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, user_id),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_tenant_memberships_tenant_user ON tenant_memberships (tenant_id, user_id, status);
CREATE INDEX idx_tenant_memberships_user ON tenant_memberships (user_id, status);
ALTER TABLE tenant_memberships ENABLE ROW LEVEL SECURITY;

-- 5. Roles & Permissions (global catalog)
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('clinic', 'platform')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY roles_read_authenticated ON roles
    FOR SELECT TO authenticated USING (true);

CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY permissions_read_authenticated ON permissions
    FOR SELECT TO authenticated USING (true);

CREATE TABLE role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY role_permissions_read_authenticated ON role_permissions
    FOR SELECT TO authenticated USING (true);

-- 6. Membership Roles (tenant-consistent composite FK to tenant_memberships)
CREATE TABLE membership_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, membership_id, role_id),
    FOREIGN KEY (tenant_id, membership_id) REFERENCES tenant_memberships(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_membership_roles_tenant_membership ON membership_roles (tenant_id, membership_id);
ALTER TABLE membership_roles ENABLE ROW LEVEL SECURITY;

-- Prevent assigning platform-scoped roles via clinic membership_roles
CREATE OR REPLACE FUNCTION enforce_clinic_role_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_scope TEXT;
BEGIN
    SELECT scope INTO v_scope FROM roles WHERE id = NEW.role_id;
    IF v_scope IS DISTINCT FROM 'clinic' THEN
        RAISE EXCEPTION 'Cannot assign non-clinic role (scope=%) to a tenant membership', v_scope;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_membership_roles_clinic_scope
    BEFORE INSERT OR UPDATE ON membership_roles
    FOR EACH ROW EXECUTE FUNCTION enforce_clinic_role_scope();

-- 7. Tenant Invitations (SHA-256 hashed token, 72h expiry, single use)
CREATE TABLE tenant_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id UUID,
    email TEXT NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id),
    token_hash TEXT NOT NULL UNIQUE,
    invited_by UUID NOT NULL REFERENCES auth.users(id),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    accepted_by UUID REFERENCES auth.users(id),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_tenant_invitations_tenant_email ON tenant_invitations (tenant_id, email);
CREATE INDEX idx_tenant_invitations_token_hash ON tenant_invitations (token_hash);
ALTER TABLE tenant_invitations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_invitations_clinic_scope
    BEFORE INSERT OR UPDATE ON tenant_invitations
    FOR EACH ROW EXECUTE FUNCTION enforce_clinic_role_scope();

-- 8. Immutable Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    correlation_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_tenant_created ON audit_logs (tenant_id, created_at DESC);
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- 9. Helper SQL functions for RLS
CREATE OR REPLACE FUNCTION current_tenant_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT tenant_id
    FROM tenant_memberships
    WHERE user_id = auth.uid()
      AND status = 'active';
$$;

CREATE OR REPLACE FUNCTION has_permission(p_tenant_id UUID, p_permission_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM tenant_memberships tm
        JOIN membership_roles mr
          ON mr.tenant_id = tm.tenant_id
         AND mr.membership_id = tm.id
        JOIN role_permissions rp
          ON rp.role_id = mr.role_id
        JOIN permissions p
          ON p.id = rp.permission_id
        WHERE tm.tenant_id = p_tenant_id
          AND tm.user_id = auth.uid()
          AND tm.status = 'active'
          AND p.key = p_permission_key
    );
$$;

-- 10. RLS Policies on tenant-scoped tables

-- Tenants: visible to active members; update requires clinic.settings.update
CREATE POLICY tenants_select_member ON tenants
    FOR SELECT USING (id IN (SELECT current_tenant_ids()));

CREATE POLICY tenants_update_authorized ON tenants
    FOR UPDATE USING (has_permission(id, 'clinic.settings.update'))
    WITH CHECK (has_permission(id, 'clinic.settings.update'));

-- Branches
CREATE POLICY branches_select_member ON branches
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));

CREATE POLICY branches_insert_authorized ON branches
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

CREATE POLICY branches_update_authorized ON branches
    FOR UPDATE USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- Tenant memberships: user can see own memberships or staff with staff.read
CREATE POLICY memberships_select_self_or_staff ON tenant_memberships
    FOR SELECT USING (
        user_id = auth.uid()
        OR has_permission(tenant_id, 'staff.read')
    );

CREATE POLICY memberships_update_staff ON tenant_memberships
    FOR UPDATE USING (has_permission(tenant_id, 'staff.update'))
    WITH CHECK (has_permission(tenant_id, 'staff.update'));

-- Membership roles
CREATE POLICY membership_roles_select_member ON membership_roles
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));

CREATE POLICY membership_roles_manage_staff ON membership_roles
    FOR ALL USING (has_permission(tenant_id, 'staff.update'))
    WITH CHECK (has_permission(tenant_id, 'staff.update'));

-- Tenant invitations
CREATE POLICY invitations_select_staff ON tenant_invitations
    FOR SELECT USING (has_permission(tenant_id, 'staff.read'));

CREATE POLICY invitations_insert_staff ON tenant_invitations
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'staff.invite'));

CREATE POLICY invitations_update_staff ON tenant_invitations
    FOR UPDATE USING (has_permission(tenant_id, 'staff.invite'))
    WITH CHECK (has_permission(tenant_id, 'staff.invite'));

-- Audit logs: append-only (select for clinic.settings.read, insert for active tenant members; never update/delete)
CREATE POLICY audit_logs_select_authorized ON audit_logs
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

CREATE POLICY audit_logs_insert_member ON audit_logs
    FOR INSERT WITH CHECK (tenant_id IN (SELECT current_tenant_ids()));
