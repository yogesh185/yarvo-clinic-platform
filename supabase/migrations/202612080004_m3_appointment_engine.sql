-- M3: Appointment Engine
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Patients (minimal M3 core; expanded in M5 with contacts, consents, encryption)
CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    patient_number TEXT NOT NULL,
    full_name TEXT NOT NULL,
    date_of_birth DATE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, patient_number),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_patients_tenant_name ON patients (tenant_id, full_name);
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY patients_select ON patients
    FOR SELECT USING (has_permission(tenant_id, 'patient.read'));
CREATE POLICY patients_insert ON patients
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'patient.create'));
CREATE POLICY patients_update ON patients
    FOR UPDATE USING (has_permission(tenant_id, 'patient.update'))
    WITH CHECK (has_permission(tenant_id, 'patient.update'));

-- 2. Appointments
CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL,
    patient_id UUID NOT NULL,
    doctor_id UUID NOT NULL,
    service_id UUID NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested' CHECK (
        status IN (
            'requested',
            'confirmed',
            'checked_in',
            'in_consultation',
            'completed',
            'cancelled',
            'no_show',
            'rejected'
        )
    ),
    booking_reference TEXT NOT NULL,
    booking_source TEXT NOT NULL DEFAULT 'website',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, booking_reference),
    UNIQUE (tenant_id, id),
    CHECK (ends_at > starts_at),
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, patient_id) REFERENCES patients(tenant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, service_id) REFERENCES clinic_services(tenant_id, id) ON DELETE RESTRICT
);

-- Exclusion constraint: database-level guarantee against double booking
ALTER TABLE appointments
    ADD CONSTRAINT no_doctor_overlap
    EXCLUDE USING gist (
        tenant_id WITH =,
        doctor_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    ) WHERE (status IN ('requested', 'confirmed', 'checked_in', 'in_consultation'));

CREATE INDEX idx_appointments_tenant_start ON appointments (tenant_id, starts_at);
CREATE INDEX idx_appointments_doctor_start ON appointments (tenant_id, doctor_id, starts_at);
CREATE INDEX idx_appointments_patient ON appointments (tenant_id, patient_id, starts_at DESC);
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY appointments_select ON appointments
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY appointments_insert ON appointments
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'appointment.create'));
CREATE POLICY appointments_update ON appointments
    FOR UPDATE USING (
        has_permission(tenant_id, 'appointment.update')
        OR has_permission(tenant_id, 'appointment.cancel')
    )
    WITH CHECK (
        has_permission(tenant_id, 'appointment.update')
        OR has_permission(tenant_id, 'appointment.cancel')
    );

-- 3. Appointment Status History
CREATE TABLE appointment_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    appointment_id UUID NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    changed_by UUID REFERENCES auth.users(id),
    reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, appointment_id) REFERENCES appointments(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_appointment_history_tenant ON appointment_status_history (tenant_id, appointment_id, created_at);
ALTER TABLE appointment_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY appointment_history_select ON appointment_status_history
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY appointment_history_insert ON appointment_status_history
    FOR INSERT WITH CHECK (
        has_permission(tenant_id, 'appointment.create')
        OR has_permission(tenant_id, 'appointment.update')
        OR has_permission(tenant_id, 'appointment.cancel')
    );

-- 4. Appointment Slot Locks (temporary holds with expires_at)
CREATE TABLE appointment_slot_locks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    locked_by UUID REFERENCES auth.users(id),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at),
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_slot_locks_tenant_doctor ON appointment_slot_locks (tenant_id, doctor_id, starts_at, expires_at);
ALTER TABLE appointment_slot_locks ENABLE ROW LEVEL SECURITY;

CREATE POLICY slot_locks_select ON appointment_slot_locks
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY slot_locks_manage ON appointment_slot_locks
    FOR ALL USING (has_permission(tenant_id, 'appointment.create'))
    WITH CHECK (has_permission(tenant_id, 'appointment.create'));

-- 5. Idempotency Keys
CREATE TABLE idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    operation TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    response_status INTEGER NOT NULL,
    response_body JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    UNIQUE (tenant_id, operation, idempotency_key)
);

CREATE INDEX idx_idempotency_keys_tenant ON idempotency_keys (tenant_id, operation, idempotency_key);
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY idempotency_select ON idempotency_keys
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY idempotency_insert ON idempotency_keys
    FOR INSERT WITH CHECK (tenant_id IN (SELECT current_tenant_ids()));

-- 6. Appointment Reminders
CREATE TABLE appointment_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    appointment_id UUID NOT NULL,
    channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'whatsapp', 'sms')),
    scheduled_at TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, appointment_id) REFERENCES appointments(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_appointment_reminders_tenant ON appointment_reminders (tenant_id, status, scheduled_at);
ALTER TABLE appointment_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY appointment_reminders_select ON appointment_reminders
    FOR SELECT USING (has_permission(tenant_id, 'appointment.read'));
CREATE POLICY appointment_reminders_manage ON appointment_reminders
    FOR ALL USING (has_permission(tenant_id, 'appointment.update'))
    WITH CHECK (has_permission(tenant_id, 'appointment.update'));
