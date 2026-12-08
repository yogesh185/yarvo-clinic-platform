-- M7: Consultations, Append-Only Clinical Notes, and Diagnoses
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

-- 1. Consultations
CREATE TABLE consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    appointment_id UUID NOT NULL,
    patient_id UUID NOT NULL,
    doctor_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    UNIQUE (tenant_id, appointment_id),
    FOREIGN KEY (tenant_id, appointment_id) REFERENCES appointments(tenant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, patient_id) REFERENCES patients(tenant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_consultations_tenant_doctor ON consultations (tenant_id, doctor_id, started_at DESC);
CREATE INDEX idx_consultations_tenant_patient ON consultations (tenant_id, patient_id, started_at DESC);
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;

-- Doctors see assigned consultations only; owners/admins have clinic-wide oversight
CREATE POLICY consultations_select ON consultations
    FOR SELECT USING (
        has_permission(tenant_id, 'consultation.read')
        AND (
            has_permission(tenant_id, 'clinic.settings.read')
            OR EXISTS (
                SELECT 1 FROM doctors d
                WHERE d.tenant_id = consultations.tenant_id
                  AND d.id = consultations.doctor_id
                  AND d.user_id = auth.uid()
            )
        )
    );

CREATE POLICY consultations_insert ON consultations
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'consultation.create'));

CREATE POLICY consultations_update ON consultations
    FOR UPDATE USING (
        has_permission(tenant_id, 'consultation.update')
        AND (
            has_permission(tenant_id, 'clinic.settings.read')
            OR EXISTS (
                SELECT 1 FROM doctors d
                WHERE d.tenant_id = consultations.tenant_id
                  AND d.id = consultations.doctor_id
                  AND d.user_id = auth.uid()
            )
        )
    )
    WITH CHECK (has_permission(tenant_id, 'consultation.update'));

-- 2. Clinical Notes (STRICTLY APPEND-ONLY: no UPDATE or DELETE policies)
CREATE TABLE clinical_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    consultation_id UUID NOT NULL,
    version INTEGER NOT NULL CHECK (version >= 1),
    author_user_id UUID NOT NULL REFERENCES auth.users(id),
    chief_complaint TEXT NOT NULL DEFAULT '',
    examination TEXT NOT NULL DEFAULT '',
    assessment TEXT NOT NULL DEFAULT '',
    plan TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, consultation_id, version),
    FOREIGN KEY (tenant_id, consultation_id) REFERENCES consultations(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_clinical_notes_tenant_consult ON clinical_notes (tenant_id, consultation_id, version DESC);
ALTER TABLE clinical_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinical_notes_select ON clinical_notes
    FOR SELECT USING (
        has_permission(tenant_id, 'consultation.read')
        AND EXISTS (
            SELECT 1 FROM consultations c
            WHERE c.tenant_id = clinical_notes.tenant_id
              AND c.id = clinical_notes.consultation_id
              AND (
                  has_permission(c.tenant_id, 'clinic.settings.read')
                  OR EXISTS (
                      SELECT 1 FROM doctors d
                      WHERE d.tenant_id = c.tenant_id
                        AND d.id = c.doctor_id
                        AND d.user_id = auth.uid()
                  )
              )
        )
    );

CREATE POLICY clinical_notes_insert ON clinical_notes
    FOR INSERT WITH CHECK (
        has_permission(tenant_id, 'consultation.create')
        OR has_permission(tenant_id, 'consultation.update')
    );

-- 3. Diagnoses
CREATE TABLE diagnoses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    consultation_id UUID NOT NULL,
    icd10_code TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, consultation_id) REFERENCES consultations(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_diagnoses_tenant_consult ON diagnoses (tenant_id, consultation_id);
ALTER TABLE diagnoses ENABLE ROW LEVEL SECURITY;

CREATE POLICY diagnoses_select ON diagnoses
    FOR SELECT USING (has_permission(tenant_id, 'consultation.read'));
CREATE POLICY diagnoses_insert ON diagnoses
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'consultation.create') OR has_permission(tenant_id, 'consultation.update'));
