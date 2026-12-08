-- Synthetic Staging Seed Data (NEVER use real patient data in staging/development)
-- Creates 3 synthetic pilot clinics: Dental, General Physician, Physiotherapy

INSERT INTO tenants (id, name, slug, specialty, status, timezone) VALUES
    ('10000000-0000-0000-0000-000000000001', 'Sharma Dental Clinic (Demo)', 'sharma-dental', 'dental', 'active', 'Asia/Kolkata'),
    ('10000000-0000-0000-0000-000000000002', 'Mehta Family Clinic (Demo)', 'mehta-clinic', 'general_physician', 'active', 'Asia/Kolkata'),
    ('10000000-0000-0000-0000-000000000003', 'Patel Physio Care (Demo)', 'patel-physio', 'physiotherapy', 'active', 'Asia/Kolkata')
ON CONFLICT (id) DO NOTHING;

INSERT INTO branches (id, tenant_id, name, is_primary) VALUES
    ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Bandra West', true),
    ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Indiranagar', true),
    ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Navrangpura', true)
ON CONFLICT DO NOTHING;

INSERT INTO clinic_profiles (tenant_id, display_name, tagline, phone, city, state, pincode, onboarding_step, onboarding_completed_at) VALUES
    ('10000000-0000-0000-0000-000000000001', 'Sharma Dental Clinic', 'Gentle, modern dental care in Mumbai', '+91 98200 00001', 'Mumbai', 'Maharashtra', '400050', 6, NOW()),
    ('10000000-0000-0000-0000-000000000002', 'Mehta Family Clinic', 'Trusted primary care in Bengaluru', '+91 98450 00002', 'Bengaluru', 'Karnataka', '560038', 6, NOW()),
    ('10000000-0000-0000-0000-000000000003', 'Patel Physio Care', 'Evidence-based rehabilitation in Ahmedabad', '+91 98250 00003', 'Ahmedabad', 'Gujarat', '380009', 6, NOW())
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO clinic_branding (tenant_id, primary_color, website_published) VALUES
    ('10000000-0000-0000-0000-000000000001', '#315CFF', true),
    ('10000000-0000-0000-0000-000000000002', '#15803D', true),
    ('10000000-0000-0000-0000-000000000003', '#1D4ED8', true)
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO clinic_domains (tenant_id, hostname, domain_type, is_primary, verified_at, status) VALUES
    ('10000000-0000-0000-0000-000000000001', 'sharma-dental.yarvohealth.in', 'subdomain', true, NOW(), 'active'),
    ('10000000-0000-0000-0000-000000000002', 'mehta-clinic.yarvohealth.in', 'subdomain', true, NOW(), 'active'),
    ('10000000-0000-0000-0000-000000000003', 'patel-physio.yarvohealth.in', 'subdomain', true, NOW(), 'active')
ON CONFLICT (hostname) DO NOTHING;

INSERT INTO tenant_subscriptions (tenant_id, plan_id, status)
SELECT '10000000-0000-0000-0000-000000000001', id, 'active' FROM subscription_plans WHERE key = 'growth'
ON CONFLICT (tenant_id) DO NOTHING;
INSERT INTO tenant_subscriptions (tenant_id, plan_id, status)
SELECT '10000000-0000-0000-0000-000000000002', id, 'trialing' FROM subscription_plans WHERE key = 'starter'
ON CONFLICT (tenant_id) DO NOTHING;
INSERT INTO tenant_subscriptions (tenant_id, plan_id, status)
SELECT '10000000-0000-0000-0000-000000000003', id, 'active' FROM subscription_plans WHERE key = 'pro'
ON CONFLICT (tenant_id) DO NOTHING;
