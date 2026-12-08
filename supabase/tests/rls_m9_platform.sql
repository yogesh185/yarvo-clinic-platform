-- pgTAP M9 Tests: Platform support role can view metadata/tickets but CANNOT read PHI tables
BEGIN;
SELECT plan(3);

INSERT INTO auth.users (id, email) VALUES
    ('99999999-9999-9999-9999-999999999999', 'support@yarvohealth.in');

INSERT INTO platform_memberships (user_id, role_id)
SELECT '99999999-9999-9999-9999-999999999999', id FROM roles WHERE key = 'platform_support';

INSERT INTO tenants (id, name, slug, specialty, status) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Patel Physio', 'patel-physio', 'physiotherapy', 'active');

INSERT INTO patients (id, tenant_id, patient_number, full_name) VALUES
    ('22220000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'P-00001', 'Riya Shah');

INSERT INTO support_tickets (tenant_id, subject, status) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Domain verification help', 'open');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '99999999-9999-9999-9999-999999999999';

SELECT is((SELECT count(*)::int FROM support_tickets WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 1, 'Platform support can read support tickets');
SELECT is((SELECT count(*)::int FROM patients), 0, 'Platform support CANNOT read patient PHI');
SELECT is((SELECT count(*)::int FROM clinical_notes), 0, 'Platform support CANNOT read clinical_notes PHI');

SELECT * FROM finish();
ROLLBACK;
