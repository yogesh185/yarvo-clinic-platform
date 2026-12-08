-- pgTAP Cross-Tenant Isolation Tests for M8 (Subscriptions & Notifications)
BEGIN;
SELECT plan(5);

INSERT INTO auth.users (id, email) VALUES
    ('11111111-1111-1111-1111-111111111111', 'owner1@clinic1.in');

INSERT INTO tenants (id, name, slug, specialty, status) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sharma Dental', 'sharma-dental', 'dental', 'active'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Patel Physio', 'patel-physio', 'physiotherapy', 'active');

INSERT INTO tenant_memberships (id, tenant_id, user_id, status) VALUES
    ('1a111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active');

INSERT INTO membership_roles (tenant_id, membership_id, role_id)
SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '1a111111-1111-1111-1111-111111111111', id FROM roles WHERE key = 'owner';

INSERT INTO tenant_subscriptions (tenant_id, plan_id, status)
SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', id, 'active' FROM subscription_plans WHERE key = 'starter';

INSERT INTO platform_invoices (tenant_id, invoice_number, amount_paise) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'INV-2026-0001', 99900);

INSERT INTO notifications (tenant_id, recipient, channel, event_type) VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'patient@example.in', 'email', 'appointment.confirmed');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

SELECT is((SELECT count(*)::int FROM tenant_subscriptions WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 subscriptions');
SELECT is((SELECT count(*)::int FROM platform_invoices WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 platform_invoices');
SELECT is((SELECT count(*)::int FROM notifications WHERE tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Cannot read Tenant 2 notifications');
SELECT is((SELECT count(*)::int FROM webhook_events), 0, 'Authenticated clinic user cannot read webhook_events');

RESET ROLE;
SELECT is(has_feature('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'custom_domain_enabled'), false, 'Starter plan does not include custom_domain_enabled');

SELECT * FROM finish();
ROLLBACK;
