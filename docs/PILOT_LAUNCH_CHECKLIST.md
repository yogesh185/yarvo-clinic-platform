# Pilot Launch Checklist

1. **Pilot Clinics:** Sign at least 3 clinics (target: 1 Dental, 1 General Physician, 1 Physiotherapy).
2. **Staging Soak Test:** Run synthetic traffic (`supabase/seed.sql`) for 7 days with zero unhandled errors.
3. **Backup Restore Drill:** Complete and time PITR restore drill per `docs/RUNBOOK_BACKUP_RESTORE.md`.
4. **Monitoring & Alerting:** Enable Sentry DSN in server env, configure uptime checks on `/api/v1/health`, and assign on-call owner.
5. **Support Channel:** Configure clinic support intake via `/support` and WhatsApp/email channel.
6. **Self-Serve Onboarding:** Verify a new clinic completes `/app/onboarding` without developer intervention.
7. **Data Export & Cancellation:** Verify suspended tenants remain read-only with data export available.
8. **Legal & Compliance:** Approve Privacy Policy, Terms of Service, DPDP Act 2023 patient consent notice, and Clinic DPA.
9. **Pricing Validation:** Confirm Razorpay Subscriptions webhook flow with pilot clinics.
10. **Rollback Plan:** Documented per release.
