-- M5: Patients, Encrypted Contacts + HMAC Lookup, Consents, Emergency Contacts, Counters
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

-- 1. Per-tenant patient number sequence table
CREATE TABLE patient_counters (
    tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
    last_number BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE patient_counters ENABLE ROW LEVEL SECURITY;

CREATE POLICY patient_counters_select ON patient_counters
    FOR SELECT USING (has_permission(tenant_id, 'patient.read'));
CREATE POLICY patient_counters_manage ON patient_counters
    FOR ALL USING (has_permission(tenant_id, 'patient.create'))
    WITH CHECK (has_permission(tenant_id, 'patient.create'));

CREATE OR REPLACE FUNCTION next_patient_number(p_tenant_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_next BIGINT;
BEGIN
    INSERT INTO patient_counters (tenant_id, last_number)
    VALUES (p_tenant_id, 1)
    ON CONFLICT (tenant_id)
    DO UPDATE SET last_number = patient_counters.last_number + 1, updated_at = NOW()
    RETURNING last_number INTO v_next;

    RETURN 'P-' || LPAD(v_next::TEXT, 5, '0');
END;
$$;

-- 2. Patient Contacts (encrypted values + keyed HMAC-SHA256 for exact-match search)
CREATE TABLE patient_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL,
    phone_encrypted TEXT,
    phone_hmac TEXT,
    email_encrypted TEXT,
    email_hmac TEXT,
    address_line1 TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    pincode TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, patient_id),
    FOREIGN KEY (tenant_id, patient_id) REFERENCES patients(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_patient_contacts_tenant_phone_hmac ON patient_contacts (tenant_id, phone_hmac);
CREATE INDEX idx_patient_contacts_tenant_email_hmac ON patient_contacts (tenant_id, email_hmac);
ALTER TABLE patient_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY patient_contacts_select ON patient_contacts
    FOR SELECT USING (has_permission(tenant_id, 'patient.read'));
CREATE POLICY patient_contacts_insert ON patient_contacts
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'patient.create'));
CREATE POLICY patient_contacts_update ON patient_contacts
    FOR UPDATE USING (has_permission(tenant_id, 'patient.update'))
    WITH CHECK (has_permission(tenant_id, 'patient.update'));

-- 3. Patient Consents (DPDP Act 2023 tracking)
CREATE TABLE patient_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('treatment_and_booking', 'appointment_reminders', 'whatsapp_updates')),
    granted BOOLEAN NOT NULL DEFAULT TRUE,
    consent_version TEXT NOT NULL DEFAULT 'v1.0',
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, patient_id, purpose),
    FOREIGN KEY (tenant_id, patient_id) REFERENCES patients(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_patient_consents_tenant ON patient_consents (tenant_id, patient_id);
ALTER TABLE patient_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY patient_consents_select ON patient_consents
    FOR SELECT USING (has_permission(tenant_id, 'patient.read'));
CREATE POLICY patient_consents_manage ON patient_consents
    FOR ALL USING (has_permission(tenant_id, 'patient.create') OR has_permission(tenant_id, 'patient.update'))
    WITH CHECK (has_permission(tenant_id, 'patient.create') OR has_permission(tenant_id, 'patient.update'));

-- 4. Patient Emergency Contacts
CREATE TABLE patient_emergency_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL,
    contact_name TEXT NOT NULL,
    relationship TEXT NOT NULL DEFAULT '',
    phone_encrypted TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, patient_id) REFERENCES patients(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_patient_emergency_contacts_tenant ON patient_emergency_contacts (tenant_id, patient_id);
ALTER TABLE patient_emergency_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY patient_emergency_select ON patient_emergency_contacts
    FOR SELECT USING (has_permission(tenant_id, 'patient.read'));
CREATE POLICY patient_emergency_manage ON patient_emergency_contacts
    FOR ALL USING (has_permission(tenant_id, 'patient.create') OR has_permission(tenant_id, 'patient.update'))
    WITH CHECK (has_permission(tenant_id, 'patient.create') OR has_permission(tenant_id, 'patient.update'));
