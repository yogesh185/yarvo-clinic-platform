-- pgTAP Cross-Tenant Isolation Tests for M5 (Patients, Contacts, Consents, Emergency Contacts)
BEGIN;
SELECT plan(5);

INSERT INTO auth.users (id, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'owner1@clinic1.in'),
    ('22222222-2222-2222-2222-222222222222', 'owner2@clinic2.in');

INSERT INTO tenants (id, name, slug, specialty, status) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sharma Dental', 'sharma-dental', 'dental', 'active'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Patel Physio', 'patel-physio', 'physiotherapy', 'active');

INSERT INTO tenant_memberships (id, tenant_id, user_id, status) VALUES
    ('1a111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active'),
    ('2b222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'active');

INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id FROM roles WHERE key = 'owner';

INSERT INTO patients (id, tenant_id, patient_number, full_name) VALUES
    ('22220000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'P-00001', 'Riya Shah');

INSERT INTO patient_contacts (tenant_id, patient_id, phone_hmac) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22220000-0000-0000-0000-000000000003', 'hmac_riya');

INSERT INTO patient_consents (tenant_id, patient_id, purpose, granted) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22220000-0000-0000-0000-000000000003', 'treatment_and_booking', true);

INSERT INTO patient_emergency_contacts (tenant_id, patient_id, contact_name, phone_encrypted) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22220000-0000-0000-0000-000000000003', 'Amit Shah', 'enc');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

SELECT is((SELECT count(*)::int FROM patient_contacts WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 patient_contacts');
SELECT is((SELECT count(*)::int FROM patient_consents WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 patient_consents');
SELECT is((SELECT count(*)::int FROM patient_emergency_contacts WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 patient_emergency_contacts');

SELECT throws_ok(
    $$INSERT INTO patient_contacts (tenant_id, patient_id, phone_hmac) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22220000-0000-0000-0000-000000000003', 'rogue')$$,
    NULL,
    'Cannot insert patient_contacts into Tenant 2'
);

RESET ROLE;
SELECT throws_ok(
    $$INSERT INTO patient_contacts (tenant_id, patient_id, phone_hmac) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22220000-0000-0000-0000-000000000003', 'cross_fk')$$,
    NULL,
    'Composite FK prevents linking Tenant 2 patient to Tenant 1'
);

SELECT * FROM finish();
ROLLBACK;
