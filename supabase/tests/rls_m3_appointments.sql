-- pgTAP Cross-Tenant Isolation & Overlap Exclusion Tests for M3
-- Run with: supabase test db

BEGIN;
SELECT plan(10);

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

-- Seed doctors, services, patients for both tenants
INSERT INTO clinic_services (id, tenant_id, name, duration_minutes) VALUES
    ('11110000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Dental Checkup', 20),
    ('22220000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Physio Checkup', 30);

INSERT INTO doctors (id, tenant_id, full_name) VALUES
    ('11110000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Dr. Sharma'),
    ('22220000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Dr. Patel');

INSERT INTO patients (id, tenant_id, patient_number, full_name) VALUES
    ('11110000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'P-0001', 'Aarav Mehta'),
    ('22220000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'P-0001', 'Riya Shah');

-- Book slot for Tenant 1 & Tenant 2
INSERT INTO appointments (id, tenant_id, branch_id, patient_id, doctor_id, service_id, starts_at, ends_at, status, booking_reference)
VALUES
    ('11110000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aa111111-1111-1111-1111-111111111111', '11110000-0000-0000-0000-000000000003', '11110000-0000-0000-0000-000000000002', '11110000-0000-0000-0000-000000000001', '2026-12-10T04:30:00Z', '2026-12-10T04:50:00Z', 'confirmed', 'APT-1001'),
    ('22220000-0000-0000-0000-000000000004', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bb222222-2222-2222-2222-222222222222', '22220000-0000-0000-0000-000000000003', '22220000-0000-0000-0000-000000000002', '22220000-0000-0000-0000-000000000001', '2026-12-10T04:30:00Z', '2026-12-10T05:00:00Z', 'confirmed', 'APT-2001');

-- Test 1: Exclusion constraint prevents overlapping active appointment for same doctor
SELECT throws_ok(
    $$INSERT INTO appointments (tenant_id, branch_id, patient_id, doctor_id, service_id, starts_at, ends_at, status, booking_reference)
      VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aa111111-1111-1111-1111-111111111111', '11110000-0000-0000-0000-000000000003', '11110000-0000-0000-0000-000000000002', '11110000-0000-0000-0000-000000000001', '2026-12-10T04:40:00Z', '2026-12-10T05:00:00Z', 'confirmed', 'APT-1002')$$,
    '23P01',
    NULL,
    'no_doctor_overlap blocks overlapping active appointment'
);

-- Test 2: Cancelled appointment frees the slot
UPDATE appointments SET status = 'cancelled' WHERE id = '11110000-0000-0000-0000-000000000004';
INSERT INTO appointments (tenant_id, branch_id, patient_id, doctor_id, service_id, starts_at, ends_at, status, booking_reference)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aa111111-1111-1111-1111-111111111111', '11110000-0000-0000-0000-000000000003', '11110000-0000-0000-0000-000000000002', '11110000-0000-0000-0000-000000000001', '2026-12-10T04:30:00Z', '2026-12-10T04:50:00Z', 'confirmed', 'APT-1003');
SELECT pass('Cancelled slot can be rebooked');

-- Test 3-10: Cross-tenant RLS isolation for User 1
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

SELECT is((SELECT count(*)::int FROM patients WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 patients');
SELECT is((SELECT count(*)::int FROM appointments WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 appointments');
SELECT is((SELECT count(*)::int FROM appointment_status_history WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 appointment_status_history');
SELECT is((SELECT count(*)::int FROM appointment_slot_locks WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 appointment_slot_locks');
SELECT is((SELECT count(*)::int FROM idempotency_keys WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 idempotency_keys');
SELECT is((SELECT count(*)::int FROM appointment_reminders WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 appointment_reminders');

SELECT throws_ok(
    $$INSERT INTO appointments (tenant_id, branch_id, patient_id, doctor_id, service_id, starts_at, ends_at, status, booking_reference)
      VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bb222222-2222-2222-2222-222222222222', '22220000-0000-0000-0000-000000000003', '22220000-0000-0000-0000-000000000002', '22220000-0000-0000-0000-000000000001', '2026-12-10T06:00:00Z', '2026-12-10T06:30:00Z', 'confirmed', 'APT-ROGUE')$$,
    NULL,
    'Cannot insert appointment into Tenant 2'
);

SELECT throws_ok(
    $$INSERT INTO patients (tenant_id, patient_number, full_name)
      VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'P-ROGUE', 'Rogue Patient')$$,
    NULL,
    'Cannot insert patient into Tenant 2'
);

SELECT * FROM finish();
ROLLBACK;
