-- pgTAP Cross-Tenant Isolation Tests for M2 (11 Clinic Configuration Tables)
-- Run with: supabase test db

BEGIN;
SELECT plan(14);

INSERT INTO auth.users (id, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'owner1@clinic1.in'),
    ('22222222-2222-2222-2222-222222222222', 'owner2@clinic2.in');

INSERT INTO tenants (id, name, slug, specialty, status) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sharma Dental', 'sharma-dental', 'dental', 'active'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Patel Physio', 'patel-physio', 'physiotherapy', 'active');

INSERT INTO branches (id, tenant_id, name, is_primary) VALUES
    ('aa111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Main Branch', true),
    ('bb222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Main Branch', true);

INSERT INTO tenant_memberships (id, tenant_id, user_id, status) VALUES
    ('1a111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active'),
    ('2b222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'active');

INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id FROM roles WHERE key = 'owner';
INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2b222222-2222-2222-2222-222222222222', id FROM roles WHERE key = 'owner';

-- Seed Tenant 2 configuration
INSERT INTO clinic_profiles (tenant_id, display_name) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Patel Physio');
INSERT INTO clinic_branding (tenant_id, primary_color) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '#315CFF');
INSERT INTO clinic_services (id, tenant_id, name, duration_minutes) VALUES ('22220000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Physio Assessment', 30);
INSERT INTO clinic_service_prices (tenant_id, service_id, amount_paise) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22220000-0000-0000-0000-000000000001', 60000);
INSERT INTO clinic_working_hours (tenant_id, branch_id, day_of_week, opens_at, closes_at) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bb222222-2222-2222-2222-222222222222', 1, '09:00', '18:00');
INSERT INTO clinic_holidays (tenant_id, holiday_date, reason) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '2026-12-25', 'Holiday');
INSERT INTO clinic_booking_settings (tenant_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
INSERT INTO doctors (id, tenant_id, full_name) VALUES ('33330000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Dr. Patel');
INSERT INTO doctor_services (tenant_id, doctor_id, service_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33330000-0000-0000-0000-000000000001', '22220000-0000-0000-0000-000000000001');
INSERT INTO doctor_branches (tenant_id, doctor_id, branch_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33330000-0000-0000-0000-000000000001', 'bb222222-2222-2222-2222-222222222222');
INSERT INTO doctor_schedules (tenant_id, doctor_id, branch_id, day_of_week, start_time, end_time) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33330000-0000-0000-0000-000000000001', 'bb222222-2222-2222-2222-222222222222', 1, '09:00', '13:00');

-- Impersonate User 1 (Tenant 1 Owner)
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

-- Cross-tenant SELECT returns 0 for every M2 table
SELECT is((SELECT count(*)::int FROM clinic_profiles WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_profiles');
SELECT is((SELECT count(*)::int FROM clinic_branding WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_branding');
SELECT is((SELECT count(*)::int FROM clinic_services WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_services');
SELECT is((SELECT count(*)::int FROM clinic_service_prices WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_service_prices');
SELECT is((SELECT count(*)::int FROM clinic_working_hours WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_working_hours');
SELECT is((SELECT count(*)::int FROM clinic_holidays WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_holidays');
SELECT is((SELECT count(*)::int FROM clinic_booking_settings WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 clinic_booking_settings');
SELECT is((SELECT count(*)::int FROM doctors WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 doctors');
SELECT is((SELECT count(*)::int FROM doctor_services WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 doctor_services');
SELECT is((SELECT count(*)::int FROM doctor_branches WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 doctor_branches');
SELECT is((SELECT count(*)::int FROM doctor_schedules WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 doctor_schedules');

-- Cross-tenant INSERT fails
SELECT throws_ok(
    $$INSERT INTO clinic_services (tenant_id, name, duration_minutes) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Rogue Service', 15)$$,
    NULL,
    'Cannot insert clinic_services into Tenant 2'
);

SELECT throws_ok(
    $$INSERT INTO doctors (tenant_id, full_name) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Rogue Doctor')$$,
    NULL,
    'Cannot insert doctors into Tenant 2'
);

-- Cross-tenant composite FK fails even as superuser
RESET ROLE;
SELECT throws_ok(
    $$INSERT INTO doctor_services (tenant_id, doctor_id, service_id)
      VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33330000-0000-0000-0000-000000000001', '22220000-0000-0000-0000-000000000001')$$,
    NULL,
    'Composite FK prevents linking Tenant 2 doctor to Tenant 1'
);

SELECT * FROM finish();
ROLLBACK;
