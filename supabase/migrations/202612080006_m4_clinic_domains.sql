-- M4: Clinic Domains for Host-to-Tenant Resolution
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

CREATE TABLE clinic_domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    hostname TEXT NOT NULL UNIQUE,
    domain_type TEXT NOT NULL DEFAULT 'subdomain' CHECK (domain_type IN ('subdomain', 'custom')),
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'disabled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clinic_domains_tenant ON clinic_domains (tenant_id, status);
CREATE INDEX idx_clinic_domains_hostname ON clinic_domains (hostname) WHERE status = 'active';
ALTER TABLE clinic_domains ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_domains_select ON clinic_domains
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));

CREATE POLICY clinic_domains_manage ON clinic_domains
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));
