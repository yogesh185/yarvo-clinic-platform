-- pgTAP Cross-Tenant & Doctor Treatment-Relationship RLS Tests for M7
BEGIN;
SELECT plan(4);

INSERT INTO auth.users (id, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'doc1@clinic1.in'),
    ('33333333-3333-3333-3333-333333333333', 'doc2@clinic1.in');

INSERT INTO tenants (id, name, slug, specialty, status) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sharma Dental', 'sharma-dental', 'dental', 'active');

INSERT INTO branches (id, tenant_id, name, is_primary) VALUES
    ('aa111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Main Branch', true);

INSERT INTO tenant_memberships (id, tenant_id, user_id, status) VALUES
    ('1a111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active'),
    ('3c333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'active');

INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id FROM roles WHERE key = 'doctor';
INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '3c333333-3333-3333-3333-333333333333', id FROM roles WHERE key = 'doctor';

INSERT INTO clinic_services (id, tenant_id, name, duration_minutes) VALUES
    ('11110000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Checkup', 20);

INSERT INTO doctors (id, tenant_id, user_id, full_name) VALUES
    ('11110000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Dr. Sharma'),
    ('33330000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'Dr. Verma');

INSERT INTO patients (id, tenant_id, patient_number, full_name) VALUES
    ('11110000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'P-0001', 'Aarav Mehta');

INSERT INTO appointments (id, tenant_id, branch_id, patient_id, doctor_id, service_id, starts_at, ends_at, status, booking_reference) VALUES
    ('11110000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aa111111-1111-1111-1111-111111111111', '11110000-0000-0000-0000-000000000003', '11110000-0000-0000-0000-000000000002', '11110000-0000-0000-0000-000000000001', '2026-12-10T04:30:00Z', '2026-12-10T04:50:00Z', 'in_consultation', 'APT-1001');

INSERT INTO consultations (id, tenant_id, appointment_id, patient_id, doctor_id) VALUES
    ('11110000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11110000-0000-0000-0000-000000000004', '11110000-0000-0000-0000-000000000003', '11110000-0000-0000-0000-000000000002');

INSERT INTO clinical_notes (tenant_id, consultation_id, version, author_user_id, chief_complaint) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11110000-0000-0000-0000-000000000005', 1, '11111111-1111-1111-1111-111111111111', 'Toothache');

-- Impersonate Dr. Verma (same clinic, NOT assigned to Dr. Sharma's consultation)
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';

SELECT is((SELECT count(*)::int FROM consultations WHERE id = '11110000-0000-0000-0000-000000000005'), 0, 'Unassigned doctor in same clinic cannot read consultation');
SELECT is((SELECT count(*)::int FROM clinical_notes WHERE consultation_id = '11110000-0000-0000-0000-000000000005'), 0, 'Unassigned doctor in same clinic cannot read clinical_notes');

-- Impersonate Dr. Sharma (assigned doctor)
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT is((SELECT count(*)::int FROM consultations WHERE id = '11110000-0000-0000-0000-000000000005'), 1, 'Assigned doctor can read consultation');

-- Append-only check: UPDATE on clinical_notes affects 0 rows under RLS
UPDATE clinical_notes SET chief_complaint = 'Tampered' WHERE consultation_id = '11110000-0000-0000-0000-000000000005';
RESET ROLE;
SELECT is((SELECT chief_complaint FROM clinical_notes WHERE consultation_id = '11110000-0000-0000-0000-000000000005' AND version = 1), 'Toothache', 'clinical_notes are strictly append-only');

SELECT * FROM finish();
ROLLBACK;
