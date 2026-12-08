-- M2: Clinic Onboarding and Configuration
-- Every table has tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

-- 1. Clinic Profiles (1:1 per tenant)
CREATE TABLE clinic_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    about TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    whatsapp_number TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    address_line1 TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL DEFAULT '',
    pincode TEXT NOT NULL DEFAULT '',
    onboarding_step INTEGER NOT NULL DEFAULT 1,
    onboarding_completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clinic_profiles_tenant ON clinic_profiles (tenant_id);
ALTER TABLE clinic_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_profiles_select ON clinic_profiles
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_profiles_insert ON clinic_profiles
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));
CREATE POLICY clinic_profiles_update ON clinic_profiles
    FOR UPDATE USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 2. Clinic Branding (1:1 per tenant)
CREATE TABLE clinic_branding (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    primary_color TEXT NOT NULL DEFAULT '#315CFF',
    accent_color TEXT NOT NULL DEFAULT '#172033',
    logo_url TEXT,
    hero_image_url TEXT,
    website_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clinic_branding_tenant ON clinic_branding (tenant_id);
ALTER TABLE clinic_branding ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_branding_select ON clinic_branding
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_branding_insert ON clinic_branding
    FOR INSERT WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));
CREATE POLICY clinic_branding_update ON clinic_branding
    FOR UPDATE USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 3. Clinic Services
CREATE TABLE clinic_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 5 AND duration_minutes <= 240),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_clinic_services_tenant ON clinic_services (tenant_id, is_active);
ALTER TABLE clinic_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_services_select ON clinic_services
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_services_manage ON clinic_services
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 4. Clinic Service Prices (tenant-consistent composite FK to clinic_services)
CREATE TABLE clinic_service_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    service_id UUID NOT NULL,
    amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, service_id),
    FOREIGN KEY (tenant_id, service_id) REFERENCES clinic_services(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_clinic_service_prices_tenant ON clinic_service_prices (tenant_id, service_id);
ALTER TABLE clinic_service_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_service_prices_select ON clinic_service_prices
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_service_prices_manage ON clinic_service_prices
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 5. Clinic Working Hours
CREATE TABLE clinic_working_hours (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    opens_at TIME,
    closes_at TIME,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, branch_id, day_of_week),
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE,
    CHECK (is_closed OR (opens_at IS NOT NULL AND closes_at IS NOT NULL AND closes_at > opens_at))
);

CREATE INDEX idx_clinic_working_hours_tenant ON clinic_working_hours (tenant_id, branch_id, day_of_week);
ALTER TABLE clinic_working_hours ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_working_hours_select ON clinic_working_hours
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_working_hours_manage ON clinic_working_hours
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 6. Clinic Holidays
CREATE TABLE clinic_holidays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    branch_id UUID,
    holiday_date DATE NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_clinic_holidays_tenant ON clinic_holidays (tenant_id, holiday_date);
ALTER TABLE clinic_holidays ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_holidays_select ON clinic_holidays
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_holidays_manage ON clinic_holidays
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 7. Clinic Booking Settings (1:1 per tenant)
CREATE TABLE clinic_booking_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    auto_confirm BOOLEAN NOT NULL DEFAULT TRUE,
    buffer_minutes INTEGER NOT NULL DEFAULT 5 CHECK (buffer_minutes >= 0 AND buffer_minutes <= 60),
    min_advance_minutes INTEGER NOT NULL DEFAULT 60 CHECK (min_advance_minutes >= 0),
    max_advance_days INTEGER NOT NULL DEFAULT 30 CHECK (max_advance_days >= 1 AND max_advance_days <= 365),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clinic_booking_settings_tenant ON clinic_booking_settings (tenant_id);
ALTER TABLE clinic_booking_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY clinic_booking_settings_select ON clinic_booking_settings
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY clinic_booking_settings_manage ON clinic_booking_settings
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 8. Doctors
CREATE TABLE doctors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    qualification TEXT NOT NULL DEFAULT '',
    specialty TEXT NOT NULL DEFAULT '',
    registration_number TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_doctors_tenant ON doctors (tenant_id, is_active);
ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctors_select ON doctors
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY doctors_manage ON doctors
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 9. Doctor Services
CREATE TABLE doctor_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL,
    service_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, doctor_id, service_id),
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, service_id) REFERENCES clinic_services(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_doctor_services_tenant ON doctor_services (tenant_id, doctor_id);
ALTER TABLE doctor_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_services_select ON doctor_services
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY doctor_services_manage ON doctor_services
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 10. Doctor Branches
CREATE TABLE doctor_branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, doctor_id, branch_id),
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_doctor_branches_tenant ON doctor_branches (tenant_id, doctor_id);
ALTER TABLE doctor_branches ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_branches_select ON doctor_branches
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY doctor_branches_manage ON doctor_branches
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

-- 11. Doctor Schedules
CREATE TABLE doctor_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    slot_duration_minutes INTEGER NOT NULL DEFAULT 20 CHECK (slot_duration_minutes >= 5 AND slot_duration_minutes <= 120),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, doctor_id) REFERENCES doctors(tenant_id, id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches(tenant_id, id) ON DELETE CASCADE,
    CHECK (end_time > start_time)
);

CREATE INDEX idx_doctor_schedules_tenant ON doctor_schedules (tenant_id, doctor_id, day_of_week);
ALTER TABLE doctor_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY doctor_schedules_select ON doctor_schedules
    FOR SELECT USING (tenant_id IN (SELECT current_tenant_ids()));
CREATE POLICY doctor_schedules_manage ON doctor_schedules
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));
