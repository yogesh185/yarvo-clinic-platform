-- pgTAP Cross-Tenant Isolation & RBAC Tests for M1
-- Run with: supabase test db

BEGIN;
SELECT plan(14);

-- Setup two users, two tenants, and memberships as superuser
INSERT INTO auth.users (id, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'owner1@clinic1.in'),
    ('22222222-2222-2222-2222-222222222222', 'owner2@clinic2.in');

INSERT INTO profiles (id, full_name, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'Dr. Sharma', 'owner1@clinic1.in'),
    ('22222222-2222-2222-2222-222222222222', 'Dr. Patel', 'owner2@clinic2.in');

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

INSERT INTO tenant_invitations (tenant_id, email, role_id, token_hash, invited_by, expires_at)
SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'staff2@clinic2.in', id, 'hash_t2_only', '22222222-2222-2222-2222-222222222222', NOW() + INTERVAL '72 hours'
FROM roles WHERE key = 'receptionist';

INSERT INTO audit_logs (tenant_id, actor_user_id, action, resource_type, resource_id) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'tenant.created', 'tenant', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');

-- Test 1: Platform role cannot be assigned via membership_roles
SELECT throws_ok(
    $$INSERT INTO membership_roles (tenant_id, membership_id, role_id)
      SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id
      FROM roles WHERE key = 'platform_super_admin'$$,
    NULL,
    'Platform role cannot be assigned to a clinic membership'
);

-- Impersonate User 1 (Tenant 1 Owner)
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

-- Test 2: has_permission is true for Tenant 1, false for Tenant 2
SELECT is(has_permission('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'staff.invite'), true, 'Owner has staff.invite in Tenant 1');
SELECT is(has_permission('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'staff.invite'), false, 'Owner 1 does NOT have staff.invite in Tenant 2');

-- Test 3-9: Cross-tenant SELECT returns 0 rows for Tenant 2 on every table
SELECT is((SELECT count(*)::int FROM profiles WHERE id = '22222222-2222-2222-2222-222222222222'), 0, 'Cannot read User 2 profile');
SELECT is((SELECT count(*)::int FROM tenants WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2');
SELECT is((SELECT count(*)::int FROM branches WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 branches');
SELECT is((SELECT count(*)::int FROM tenant_memberships WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 memberships');
SELECT is((SELECT count(*)::int FROM membership_roles WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 membership_roles');
SELECT is((SELECT count(*)::int FROM tenant_invitations WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 invitations');
SELECT is((SELECT count(*)::int FROM audit_logs WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 audit_logs');

-- Test 10-14: Cross-tenant INSERT/UPDATE fails for Tenant 2
SELECT throws_ok(
    $$INSERT INTO branches (tenant_id, name) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Rogue Branch')$$,
    NULL,
    'Cannot insert branch into Tenant 2'
);

SELECT throws_ok(
    $$INSERT INTO tenant_invitations (tenant_id, email, role_id, token_hash, invited_by, expires_at)
      SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'rogue@clinic2.in', id, 'rogue_hash', '11111111-1111-1111-1111-111111111111', NOW() + INTERVAL '72 hours'
      FROM roles WHERE key = 'receptionist'$$,
    NULL,
    'Cannot insert invitation into Tenant 2'
);

SELECT throws_ok(
    $$INSERT INTO audit_logs (tenant_id, actor_user_id, action, resource_type)
      VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'rogue.action', 'tenant')$$,
    NULL,
    'Cannot insert audit log into Tenant 2'
);

UPDATE tenants SET name = 'Hacked' WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
RESET ROLE;
SELECT is((SELECT name FROM tenants WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Patel Physio', 'Tenant 2 name unchanged after cross-tenant UPDATE attempt');

SELECT * FROM finish();
ROLLBACK;
