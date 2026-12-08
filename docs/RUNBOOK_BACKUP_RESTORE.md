# Backup & Restore Runbook (YARVO Clinic Platform)

## 1. Backup Policy
- **Database:** Supabase Postgres in `ap-south-1` (Mumbai) with Point-in-Time Recovery (PITR) enabled and daily automated snapshots.
- **Storage:** Private buckets only; object versioning enabled for patient documents and prescriptions.

## 2. Timed Restore Drill (Pre-Pilot Gate)
1. Provision a clean staging Supabase project in `ap-south-1`.
2. Record start timestamp (`T0`).
3. Restore latest PITR backup to the staging project.
4. Run `supabase db diff` and verify row counts on `tenants`, `appointments`, `patients`, and `audit_logs`.
5. Run `supabase test db` to confirm all RLS policies and exclusion constraints (`no_doctor_overlap`) are intact.
6. Record completion timestamp (`T1`) and verify `T1 - T0` meets the Recovery Time Objective (RTO <= 60 minutes).

## 3. Rollback Procedure
- For failed migrations: restore from pre-migration PITR timestamp, revert application deployment in Vercel, and notify pilot clinics if maintenance window exceeded 5 minutes.
