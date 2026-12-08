-- M8: SaaS Subscriptions, Feature Entitlements, Webhook Replay Protection, and Notifications
-- Clinic-scoped tables have tenant_id NOT NULL, an index starting with tenant_id, and RLS enabled.

-- 1. Subscription Plans & Features (global catalog)
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL UNIQUE CHECK (key IN ('starter', 'growth', 'pro', 'enterprise')),
    name TEXT NOT NULL,
    monthly_price_paise INTEGER NOT NULL,
    annual_price_paise INTEGER NOT NULL,
    trial_days INTEGER NOT NULL DEFAULT 14,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_read_all ON subscription_plans FOR SELECT USING (true);

CREATE TABLE plan_features (
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (plan_id, feature_key)
);

ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_features_read_all ON plan_features FOR SELECT USING (true);

-- Seed initial plans & entitlements
INSERT INTO subscription_plans (key, name, monthly_price_paise, annual_price_paise) VALUES
    ('starter', 'Starter', 99900, 999000),
    ('growth', 'Growth', 249900, 2499000),
    ('pro', 'Pro', 499900, 4999000),
    ('enterprise', 'Enterprise', 999900, 9999000)
ON CONFLICT (key) DO NOTHING;

INSERT INTO plan_features (plan_id, feature_key, enabled)
SELECT id, f.key, true
FROM subscription_plans sp
CROSS JOIN (VALUES
    ('website_enabled'),
    ('appointment_booking_enabled')
) AS f(key)
ON CONFLICT DO NOTHING;

INSERT INTO plan_features (plan_id, feature_key, enabled)
SELECT id, f.key, true
FROM subscription_plans sp
CROSS JOIN (VALUES
    ('whatsapp_notifications_enabled'),
    ('multiple_doctors_enabled'),
    ('custom_domain_enabled')
) AS f(key)
WHERE sp.key IN ('growth', 'pro', 'enterprise')
ON CONFLICT DO NOTHING;

INSERT INTO plan_features (plan_id, feature_key, enabled)
SELECT id, f.key, true
FROM subscription_plans sp
CROSS JOIN (VALUES
    ('multiple_branches_enabled'),
    ('advanced_reports_enabled')
) AS f(key)
WHERE sp.key IN ('pro', 'enterprise')
ON CONFLICT DO NOTHING;

-- 2. Tenant Subscriptions
CREATE TABLE tenant_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    status TEXT NOT NULL DEFAULT 'trialing' CHECK (
        status IN ('trialing', 'active', 'past_due', 'suspended', 'cancelled')
    ),
    billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
    provider_subscription_id TEXT UNIQUE,
    current_period_ends_at TIMESTAMPTZ,
    grace_period_ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenant_subscriptions_tenant ON tenant_subscriptions (tenant_id, status);
ALTER TABLE tenant_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_subscriptions_select ON tenant_subscriptions
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

-- 3. Subscription Events
CREATE TABLE subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscription_events_tenant ON subscription_events (tenant_id, created_at DESC);
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY subscription_events_select ON subscription_events
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

-- 4. Platform Invoices
CREATE TABLE platform_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL UNIQUE,
    amount_paise INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('draft', 'issued', 'paid', 'void')),
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_platform_invoices_tenant ON platform_invoices (tenant_id, issued_at DESC);
ALTER TABLE platform_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_invoices_select ON platform_invoices
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

-- 5. Webhook Events (replay protection via unique provider_event_id)
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL,
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, provider_event_id)
);

ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
-- Service-role only; no client policies

-- 6. Notifications & Deliveries
CREATE TABLE notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'sms')),
    subject TEXT NOT NULL DEFAULT '',
    body_template TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, event_type, channel),
    UNIQUE (tenant_id, id)
);

CREATE INDEX idx_notification_templates_tenant ON notification_templates (tenant_id, event_type);
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_templates_select ON notification_templates
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));
CREATE POLICY notification_templates_manage ON notification_templates
    FOR ALL USING (has_permission(tenant_id, 'clinic.settings.update'))
    WITH CHECK (has_permission(tenant_id, 'clinic.settings.update'));

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    recipient TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'sms', 'in_app')),
    template_id UUID,
    event_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
    scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ,
    provider_reference TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, id),
    FOREIGN KEY (tenant_id, template_id) REFERENCES notification_templates(tenant_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_notifications_tenant_status ON notifications (tenant_id, status, scheduled_at);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_select ON notifications
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

CREATE TABLE notification_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    notification_id UUID NOT NULL,
    attempt INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, notification_id) REFERENCES notifications(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_notification_deliveries_tenant ON notification_deliveries (tenant_id, notification_id);
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY notification_deliveries_select ON notification_deliveries
    FOR SELECT USING (has_permission(tenant_id, 'clinic.settings.read'));

-- 7. SQL helper has_feature(tenant_id, feature_key)
CREATE OR REPLACE FUNCTION has_feature(p_tenant_id UUID, p_feature_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM tenant_subscriptions ts
        JOIN plan_features pf ON pf.plan_id = ts.plan_id
        WHERE ts.tenant_id = p_tenant_id
          AND ts.status IN ('trialing', 'active', 'past_due')
          AND pf.feature_key = p_feature_key
          AND pf.enabled = TRUE
    );
$$;
