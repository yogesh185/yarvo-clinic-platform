-- M1 Seed: Clinic Roles, Platform Roles, Permissions, and Role-Permission Mappings

INSERT INTO roles (key, name, scope) VALUES
    ('owner', 'Clinic Owner', 'clinic'),
    ('admin', 'Clinic Admin', 'clinic'),
    ('doctor', 'Doctor', 'clinic'),
    ('receptionist', 'Receptionist', 'clinic'),
    ('billing', 'Billing Staff', 'clinic'),
    ('assistant', 'Nurse / Assistant', 'clinic'),
    ('platform_super_admin', 'Platform Super Admin', 'platform'),
    ('platform_support', 'Platform Support', 'platform')
ON CONFLICT (key) DO NOTHING;

INSERT INTO permissions (key, description) VALUES
    ('appointment.read', 'View appointments'),
    ('appointment.create', 'Create appointments'),
    ('appointment.update', 'Update or check in appointments'),
    ('appointment.cancel', 'Cancel appointments'),
    ('patient.read', 'View patient demographics'),
    ('patient.create', 'Register new patients'),
    ('patient.update', 'Update patient demographics'),
    ('consultation.read', 'View clinical consultations'),
    ('consultation.create', 'Create clinical consultations'),
    ('consultation.update', 'Update clinical consultations'),
    ('prescription.read', 'View prescriptions'),
    ('prescription.create', 'Issue prescriptions'),
    ('billing.read', 'View invoices and payments'),
    ('billing.create', 'Create invoices and record payments'),
    ('billing.refund', 'Process refunds'),
    ('staff.read', 'View clinic staff and invitations'),
    ('staff.invite', 'Invite clinic staff'),
    ('staff.update', 'Update staff roles and status'),
    ('clinic.settings.read', 'View clinic configuration and audit logs'),
    ('clinic.settings.update', 'Update clinic configuration')
ON CONFLICT (key) DO NOTHING;

-- Helper mapping: Owner & Admin get all clinic permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key IN ('owner', 'admin')
ON CONFLICT DO NOTHING;

-- Doctor permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
    'appointment.read',
    'appointment.update',
    'patient.read',
    'consultation.read',
    'consultation.create',
    'consultation.update',
    'prescription.read',
    'prescription.create',
    'billing.read'
)
WHERE r.key = 'doctor'
ON CONFLICT DO NOTHING;

-- Receptionist permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
    'appointment.read',
    'appointment.create',
    'appointment.update',
    'appointment.cancel',
    'patient.read',
    'patient.create',
    'patient.update',
    'billing.read',
    'billing.create'
)
WHERE r.key = 'receptionist'
ON CONFLICT DO NOTHING;

-- Billing staff permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
    'appointment.read',
    'patient.read',
    'billing.read',
    'billing.create',
    'billing.refund'
)
WHERE r.key = 'billing'
ON CONFLICT DO NOTHING;

-- Nurse / Assistant permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
    'appointment.read',
    'appointment.update',
    'patient.read',
    'consultation.read'
)
WHERE r.key = 'assistant'
ON CONFLICT DO NOTHING;
