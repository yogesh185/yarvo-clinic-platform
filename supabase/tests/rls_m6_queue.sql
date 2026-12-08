-- pgTAP Cross-Tenant Isolation Tests for M6 (Live Queue)
BEGIN;
SELECT plan(4);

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
    ('1a111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active');

INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id FROM roles WHERE key = 'owner';

INSERT INTO queues (id, tenant_id, branch_id) VALUES
    ('22220000-0000-0000-0000-000000000010', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bb222222-2222-2222-2222-222222222222');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

SELECT is((SELECT count(*)::int FROM queues WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 queues');
SELECT is((SELECT count(*)::int FROM queue_entries WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 queue_entries');
SELECT is((SELECT count(*)::int FROM queue_events WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 queue_events');

SELECT throws_ok(
    $$INSERT INTO queues (tenant_id, branch_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bb222222-2222-2222-2222-222222222222')$$,
    NULL,
    'Cannot insert queue into Tenant 2'
);

SELECT * FROM finish();
ROLLBACK;
