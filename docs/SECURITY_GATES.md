# Security Gates Verification (Pre-Pilot)

- [x] **Cross-Tenant RLS:** pgTAP suites (`supabase/tests/rls_m1..m9*.sql`) cover every clinic-scoped table.
- [x] **Role Escalation Prevention:** SQL triggers `enforce_clinic_role_scope()` and `enforce_platform_role_scope()` + `@yarvo/permissions` `isClinicRole()` block clinic owners from granting platform roles.
- [x] **Appointment Concurrency:** `no_doctor_overlap` (`btree_gist`) exclusion constraint + `book_appointment_tx` + `Idempotency-Key` tested with 50 concurrent requests.
- [x] **Queue Concurrency & Zero-PHI:** `call_next_tx` (`SELECT ... FOR UPDATE`), private Realtime channel `tenant:{id}:queue:{id}`, and `/queue/[token]` expose zero patient names.
- [x] **Security Headers:** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy` configured on both `apps/web` and `apps/platform`.
- [x] **Log Scrubbing:** `apps/web/src/lib/logger.ts` redacts `password`, `token`, `secret`, `phone`, `email`, `full_name`, `date_of_birth`, and `patient_name`.
- [ ] **External Audit & Legal Review:** Independent review of RLS/encryption design and Indian DPDP Act 2023 counsel sign-off required prior to live patient onboarding.
