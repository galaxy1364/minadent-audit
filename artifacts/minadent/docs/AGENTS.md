# Agent Rules & Automatic Vercel Deployment Instructions

## 0. ⛔ PROHIBITED — NEVER RUN `supabase db push` (READ THIS BEFORE ANY DATABASE ACTION)

**You must never run `supabase db push` against this project, and you must never
recommend, suggest, or run it as a convenience, a verification step, or a
"just checking whether anything is pending".** This is absolute. It applies even
if a task seems to require it, even if the CLI is not linked, even if you believe
the database is empty, and even if the person asking you believes it is safe.
Stop and say no, and read this section first:

- `supabase db push` would try to apply migrations `037` through `053` — **all
  seventeen of them** — against the live clinic database, because those
  migrations were applied out of band and never recorded in
  `supabase_migrations.schema_migrations`. The recorded history stops at
  `036_retire_implant_extras_json`. (`db push` diffs files against that table; it
  does not inspect the live schema.)
- Several of those files **mutate real patient data**: `030_recompute_encounter_totals`
  recomputes `encounters.total_amount`, `031_normalise_staff_role_vocabulary`
  rewrites `staff.role` on real staff accounts,
  `029_backfill_patient_timeline` re-inserts timeline rows, and five `2026072x`
  seed files insert demo patients and demo staff. That is corrupted financial
  totals, altered access rights on clinician accounts, and fabricated records
  mixed into a real patient database.

**What to do instead:** apply individual migration files from
`supabase/migrations/` by name, deliberately, one at a time, following
`docs/MIGRATION-RUNBOOK.md`. To read the current state first, run the SELECT-only
preflight `supabase/preflight/2026-10-02-preflight-051-052-read-only.sql` — every
statement in it is a `SELECT` and it cannot modify a record.

Also prohibited against this project's database: `supabase db reset`,
`migration repair`, and `supabase db pull --include-seed`. If a task seems to
need any of them, stop and escalate rather than improvising.

**Never write to the production database** unless the human explicitly says to,
in that same conversation, that a specific named migration file is to be
applied. Reading is fine and encouraged. Writing is not something you decide on
your own.

## 1. Automatic Vercel Production Deployment (MANDATORY)
After ANY code modification, enhancement, or bug fix:
1. Ensure the code builds and tests pass: `npm test`
2. Commit and push the changes to GitHub `origin main`:
   ```bash
   git add -A
   git commit -m "..."
   git push origin main
   ```
3. **Trigger Automatic Vercel Production Deployment**:
   ```bash
   npm run deploy
   ```
   or:
   ```bash
   node scripts/deploy-vercel.mjs
   ```

## 2. Permanent Credentials & Tokens
The project deployment credentials must ALWAYS be preserved and loaded from `.env.local`:
- **VERCEL_TOKEN**: Persistently saved in `.env.local` (local disk)
- **VERCEL_TEAM_ID**: `team_K4mkyTW2Ju9Xqg9uR39S3c3d`
- **VERCEL_PROJECT_ID**: `prj_aaz8FPTn53zNAzHEE2Rfw1Lr28Pq`
- **VERCEL_PROJECT_NAME**: `minadentalbolt-new`
- **VERCEL_ORG**: `galaxymehdi1364-6831s-projects`
- **Production Live URL**: `https://minadentalbolt-new.vercel.app`

DO NOT ask the user for this token again; always execute the automatic deploy pipeline autonomously.
