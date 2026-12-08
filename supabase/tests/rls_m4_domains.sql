-- pgTAP Cross-Tenant Isolation Tests for M4 (clinic_domains)
BEGIN;
SELECT plan(3);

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

INSERT INTO clinic_domains (tenant_id, hostname, domain_type, is_primary, verified_at, status) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'patelphysio.yarvohealth.in', 'subdomain', true, NOW(), 'active');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

SELECT is((SELECT count(*)::int FROM clinic_domains WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 domains');

SELECT throws_ok(
    $$INSERT INTO clinic_domains (tenant_id, hostname) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'hijack.yarvohealth.in')$$,
    NULL,
    'Cannot insert domain for Tenant 2'
);

SELECT throws_ok(
    $$INSERT INTO clinic_domains (tenant_id, hostname) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'patelphysio.yarvohealth.in')$$,
    '23505',
    NULL,
    'Duplicate hostname across tenants is rejected'
);

SELECT * FROM finish();
ROLLBACK;
