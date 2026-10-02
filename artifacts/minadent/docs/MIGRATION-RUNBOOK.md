# ⛔ STOP — NEVER RUN `supabase db push` AGAINST THIS PROJECT

**`supabase db push` MUST NOT be run against `minadent-production`
(`gkxkihdibkmpryopbkkz`), or against any clone of that database. Not once. Not as
a trial. Not as "`--dry-run` and then the real thing, to be sure". There is no
flag, flag combination, or sequencing that makes it safe here.**

This is not a style preference. It is a verified data-corruption hazard.

### Why — the history table and the schema disagree, and `db push` believes the history table

`supabase db push` decides what to apply by diffing **the files on disk** against
**the rows in `supabase_migrations.schema_migrations`**. It does not inspect the
live schema. On this project those two inputs disagree badly.

Read-only against production, 2026-10-02:

- `supabase_migrations.schema_migrations` holds **57 applied rows**, and the
  newest is `20260904163110` = `036_retire_implant_extras_json`. The history
  stops there.
- The **actual schema is far past `036`**. Migrations **`037` through `053` were
  applied out of band and never recorded** — `050`, `051`, `052` and `053`
  included.

So `db push` reads a history that ends at `036`, matches it against a directory
whose newest file is `053`, and concludes that **all seventeen files from `037`
to `053` are pending.**

### What it would actually do

It would re-apply all seventeen, in order, against a live clinic holding real
patient records. Several of them **mutate production data**, and they are not the
benign additive kind:

| File | What re-running it would do |
|---|---|
| `029_backfill_patient_timeline` | Re-inserts `patient_timeline` rows for real patients |
| `030_recompute_encounter_totals` | Recomputes `encounters.total_amount` across the clinic |
| `031_normalise_staff_role_vocabulary` | Rewrites `staff.role` on real staff accounts |
| five `2026072x` seed files | `INSERT`s demo patients and demo staff |

`030` and `031` are the ones that would do real damage, and they are quiet about
it. `030` overwrites **financial totals** with values re-derived by replaying a
2026 rule set over clinic data that has since moved on. `031` overwrites **role
assignments** — and a wrong `staff.role` is not a cosmetic field, it is a
permissions change on a clinician's account. Neither announces itself; both
succeed, and the corruption is only noticed later, when a balance or an access
decision is already wrong.

The five seed files then inject **fabricated demo patients and demo staff** into
a database of real patients. Once written, those rows are indistinguishable from
real records by anything in the app. Removing them later is a manual,
error-prone delete against a table that also holds real data.

The DDL in `037`–`049` is largely `IF NOT EXISTS` and would quietly no-op. **That
is what makes this worse, not better:** the run gets most of the way through
looking healthy, and corrupts data in the middle of it. There is no cheap
partial outcome to fall back on.

### What to do instead

**Apply individual migration files, deliberately, one at a time**, after a
read-only preflight — the procedure further down this file. Never let a tool pick
the file list for you on this database. A migration is something you choose to
run after reading what it does, not something a diff decides for you.

To check the current state before touching anything, run the SELECT-only
preflight:

```
supabase/preflight/2026-10-02-preflight-051-052-read-only.sql
```

Every statement in that file is a `SELECT`; it cannot modify a record. **Section
A** reports what the history table claims. **Section B** reports whether 051's
policies are in place. **Section C** reports whether 052's constraints are in
place and whether any existing row would block them.

> **The trap this preflight exists to defuse:** because the history stops at
> `036`, A3 reporting `036` as the newest row does **not** mean `037`+ are absent
> from the *database*. It means they are absent from the *record*. On this
> project, a migration's applied status is a question for the live schema — never
> for `schema_migrations`, and never for a code comment. Both of those have
> already been wrong here, and acting on them is how this landmine gets stepped
> on.

---

# Applying the pending migrations to minadent-production

**Status: `050` and `053` NOT APPLIED. `051` and `052` ARE ALREADY APPLIED — the
retraction below is dated 2026-10-02 and supersedes the earlier claim.**

`050` and `053` are written, reviewed and sitting in the repo. They are not on
the server. This file is the runbook for putting them there safely.

Read this before running anything. The database holds real patient records.

---

## ⛔ Correction (2026-10-02, read-only, verified against production): `051` and `052` are ALREADY APPLIED

Earlier versions of this runbook — and code comments in and around the migration
files that mirrored it — stated that `051` and `052` were pending and had never
been run. **That claim is wrong, and is retracted here.** Direct read-only
queries against production show the exact post-condition of both:

- **`051_close_role_blind_rls` — DONE.** All four
  `clinic_authenticated_rbac*` policies exist on all eight tables
  (`payment_plans`, `doctor_schedules`, `personal_finance_items`, `lab_orders`,
  `cash_register_sessions`, `sms_templates`, `notification_logs`, `sms_logs`),
  RLS is enabled on all eight, and **zero** role-blind `authenticated` policies
  survive. That is precisely 051's intended end state.
- **`052_harden_public_booking` — DONE.** All seven `obr_*` CHECK constraints
  exist on `online_booking_requests` with 052's exact definitions, **and**
  `staff_manage_booking_requests` is already gated by
  `(clinic_id = app_clinic_id()) AND has_module_permission('/appointments')`,
  which is 052's other change.

**Neither needs applying. Do not re-apply them.** Preflight sections **B2** and
**C1** reproduce this check and are the thing to re-run if you want to confirm it
yourself.

This is the same class of error as the `053`/`sync_version` retraction further
down this file: a migration's applied status was inferred from a code comment
instead of being asked of the database, and the inference was wrong. The comments
inside the migration files still describe them as pending — treat those comments
as unverified claims, not as state.

`050` and `053` remain genuinely outstanding, for the reasons under "Why they
are not applied yet" below.

## Why they are not applied yet

`minadent-production` (`gkxkihdibkmpryopbkkz`) is a live clinic database. Applying
DDL to it was deliberately left to a human, for two reasons:

1. **No toolchain.** The Supabase CLI is not installed on the audit machine, and
   the anon key that ships in `src/lib/supabase.ts` cannot execute DDL through
   PostgREST. There is no legitimate way to apply these from here.
2. **No staging database.** There is no place to apply them that is not the real
   clinic.

They have, however, now been **rehearsed end-to-end against a real PostgreSQL 16**
in a throwaway Docker container. See "What the rehearsal found" below.

## Correction: `053` is **not** blocked, and the reason it was believed to be is false

An earlier draft of this file, and a deploy-safety review brief derived from it,
carried this claim:

> "Preflight found production still missing `sync_version` on `perio_exams` and
> `ortho_exams`, so `_053` is blocked/rolled back on production."

**That claim is false and is retracted here.** Direct queries against the live
database establish, with no production change of any kind:

- `perio_exams` and `ortho_exams` both **exist** and both **have `sync_version`**.
  A deliberately impossible column name (`zz_definitely_not_a_column_zz`) on
  those same two tables returns `HTTP 400` with PostgREST code `42703` ("column
  does not exist"), so the check is demonstrably capable of detecting an absent
  column - and the real `sync_version` query returns `HTTP 200` on both.
- The production `public` schema holds **47 tables**. **39 have `sync_version`;
  8 do not**: `clinic_settings`, `minadent_entity_records`, `notification_logs`,
  `online_booking_requests`, `patient_timeline`, `push_subscriptions`,
  `sms_logs`, `users`. All eight are sync-irrelevant - config key/value,
  auth-adjacent, ephemeral logs, derived public intake. **Not one of them is in
  `053`'s expected list.**
- Every table `053` does expect has the column, all six `implant_*` tables
  included, plus `sms_templates`.

**Verdict: `053` is blocked on nothing.** Its guard (`RAISE EXCEPTION` when an
expected table is still missing) cannot fire; `ADD COLUMN IF NOT EXISTS` has
nothing left to add; and its one destructive statement - dropping `sync_version`
from the append-only `patient_timeline` - matches how that table is already
meant to be. **Production already satisfies the intent of `053`.**

What is left of `053` that is not column work is its second block, the
`CREATE INDEX IF NOT EXISTS` pairs. Whether those indexes are already present on
production is not answered by this document and was not checked here. That is
the only outstanding reason to run `053`, and it is a performance change, not a
correctness one.

The same premise was hardcoded on the client, and that one was a live data-loss
bug. `src/lib/sync.ts` carried a `PENDING_SERVER_MIGRATION` set naming
`perio_exams`, `ortho_exams` and `manual_reminders` as "local-only until `050`
is deployed", and skipped them by **name**: `pullTable` returned before issuing
any query for them, and `pushQueue` filtered their queued writes out of every
batch without counting them anywhere the clinician could see. Since all three
tables exist on production, a periodontal chart, an orthodontic chart or a
manual reminder recorded on a device never reached the server and never
appeared on a second device — silently, and with no way to recover it.

The set is gone. Nothing is skipped by name any more: a table the server
genuinely lacks is discovered by asking, cools down for ten minutes, and has its
queued writes parked and counted in `SyncResult.heldLocallyOnly`, which is what
drives the "نیاز به بررسی همگام‌سازی" banner. **Applying `050` is therefore no
longer a prerequisite for these three tables to sync** — they already sync.

The ordering rule below still stands on its own merits - `050` before `053` is
simply how the files are numbered - but it is **not** currently shielding you
from a live blocker.

## What the rehearsal found

All four migrations were executed against a synthetic schema. That is not the same
as production, but it caught two things that review had not:

**1. A real bug in 050, now fixed.** `manual_reminders` exists on the live
server but was created by hand, not by a migration. `050` opens with
`CREATE TABLE IF NOT EXISTS`, so against that table it is a no-op — and the file
promises on line 36 that "the ALTERs below bring it up to date instead". They did
not: the ALTERs added only `reminder_sent_at`, `push_sent_at` and
`reminder_status`, while the index definitions two lines later reference
`due_date` and `patient_id`, which a hand-created table may well not have. The
rehearsal failed there with `column "due_date" does not exist`.

Fixed by adding those columns defensively before the indexes, nullable so they
cannot fail against a populated table. Re-tested against a deliberately
hand-created `manual_reminders` holding a row: migration now completes, the
existing row survives, both indexes are created.

**2. Migrations 050-052 need two server functions that may not be there yet.**
All three build RLS policies that call `app_clinic_id()` and
`has_module_permission()`, created by migrations `038` and `040`. If either is
missing on the server, the policy statements fail, the policies are never
created, and `050` stops on its own guard with a message that blames RLS and the
new tables — pointing at the wrong thing entirely. Since the live database is
several migrations behind, this cannot be assumed either way. Preflight section 6
now checks both functions explicitly and tells you which migration to apply.

Also verified: `053` correctly refuses to run when a table is missing and rolls
back completely (**0 columns, 0 indexes** left behind), and correctly creates 39
columns and 70 indexes when the schema is complete, excluding `patient_timeline`
by design.

## The order matters, and one failure mode is worth understanding

Migrations must be applied in this order:

| # | File | What it does | Reversible? |
|---|------|--------------|--------------|
| 1 | `20260930_050_create_missing_sync_tables.sql` | Creates `perio_exams`, `ortho_exams` - **both already exist on production, so `CREATE TABLE IF NOT EXISTS` is a no-op there** | Yes, `DROP TABLE` |
| 2 | `20260930_051_close_role_blind_rls.sql` | Tightens RLS on role tables - **ALREADY APPLIED on production (verified 2026-10-02). Do not re-apply** | Yes, re-run prior policies |
| 3 | `20260930_052_harden_public_booking.sql` | Hardens the public booking form - **ALREADY APPLIED on production (verified 2026-10-02). Do not re-apply** | Yes |
| 4 | `20260930_053_add_sync_version.sql` | Adds `sync_version` to 40 tables - **every one of them already has it on production** | Yes, `DROP COLUMN` |

**If you apply `053` before `050`, it fails and nothing happens.** `053` ends with
a `RAISE EXCEPTION` that fires when any expected table is missing, and Supabase
runs each migration in a single transaction, so the exception rolls the whole
thing back. This is deliberate: a migration that half-applies is worse than one
that cleanly refuses. But it means a bad ordering looks like a mysterious error
rather than an obvious one, which is why the preflight exists.

> As of the production check above this is a **theoretical** failure mode here: no
> expected table is missing, so `053` would run to completion in any order. The
> rule is kept because it is what makes the sequence correct on a fresh
> environment built from these migrations, where `050` really is the thing that
> creates the tables.

Every migration is written to be re-runnable - `ADD COLUMN IF NOT EXISTS`,
`CREATE INDEX IF NOT EXISTS` - so re-applying one that already succeeded is
harmless. That is your safety net, not a licence to skip the preflight.

## Procedure

### Step 1 - Read the current state (read-only, safe)

Supabase Dashboard -> SQL Editor. Run:

```
supabase/preflight/2026-09-30-preflight-read-only.sql
```

Every statement in that file is a `SELECT`. It cannot modify a record.

**Read sections 1 and 6 first** — both are hard blockers:

Section 1:

- Any row saying **`BLOCKER`** -> `050` has not been applied. Stop and apply it
  first. This is the expected starting state.
- Any row saying **`apply 053_add_sync_version`** -> normal, that is the work.
- Every row saying **`already done`** -> `053` is already applied. Do not re-run.

Section 6:

- Any row saying **`BLOCKER`** -> `app_clinic_id()` or `has_module_permission()`
  is missing, and migrations 050, 051 and 052 will **all** fail their RLS
  verification. Apply the migration named in that row first.
- **Do not work around this** by disabling the verification guard. These two
  functions are what scope every row to its own `clinic_id`; removing them turns
  per-tenant isolation into a full table read across clinics.

Section 3 is the one to read most carefully. It reports the known gap in this
repo's history: **`manual_reminders` exists on the server but no migration in
this repository creates it.** Its definition lives only on the live database.

That is a real problem for a fresh environment. Anyone who provisions a new
database from these migrations will get an app that references a table which
does not exist. It should be fixed by adding the create statement for
`manual_reminders` as a migration, so the schema stops depending on undocumented
production state. That is tracked as an open finding, not as a step here.

### Step 2 - Back up before anything else

Run this first, before step 3. Not optional.

```sql
create schema if not exists backup_20260930;
create table backup_20260930.patients        as select * from public.patients;
create table backup_20260930.encounters     as select * from public.encounters;
create table backup_20260930.treatments     as select * from public.treatments;
create table backup_20260930.payments       as select * from public.payments;
create table backup_20260930.tooth_records  as select * from public.tooth_records;
```

Then take a real platform backup too: Supabase Dashboard -> Database ->
Backups -> confirm automated daily backups are enabled and note the most recent
successful one. The tables above are a safety net for the schema change, not a
substitute for a verified platform backup.

### Step 3 - Apply, one file at a time

Apply each file separately, in numeric order, in the SQL Editor. After each one,
confirm it succeeded before moving to the next. Do not paste them all at once: if
the second one fails you want to know which.

**In practice only `050` then `053` remain** — `051` and `052` are already live
(see the retraction at the top). Run those two files by name, individually, in the
SQL Editor. **Do not substitute `supabase db push` for this step, and do not use
it as a "just to be sure the rest is applied" check.** That is precisely the
operation the warning at the top of this file exists to prevent.

`053` will be visibly slower than the others because it alters 40 tables and
creates up to 80 indexes. That is expected. A lock timeout on a large table would
show as an error rather than a partial success, because of the transaction
described above.

### Step 4 - Verify

Re-run the preflight file. Section 1 should now report `already done` on every
row. Section 4 should show `patient_timeline` with `created_at` present and
`sync_version` **absent** - `053` deliberately drops it, because that table is
append-only and a version counter on it would be meaningless.

Then confirm the app still works: sign in, open a patient, save an edit, and
watch a sync tick complete. The client-side conflict detection only activates
once the column exists, so the first edit after `053` is the one to watch.

## What happens if you change your mind

- `053`: `ALTER TABLE <t> DROP COLUMN sync_version;` on each table. Be aware this
  is **not** a clean rollback, and the detail matters more than the command:

  The guarded write path in `src/lib/sync.ts:307` filters with
  `.eq('sync_version', base)`. If the column does not exist, PostgREST returns a
  *column-not-found error*, which the code rethrows at `sync.ts:310`. It does
  **not** return an empty result set, so this does not quietly fall back to
  last-write-wins as one might hope.

  In practice the damage is limited: the throw lands in the catch at
  `sync.ts:354`, the queue entry is marked failed and **kept**, not deleted, so
  no edit is lost. You get sync errors in the UI for entries that still carry a
  `base_sync_version`, until those local base values clear. Rows that were never
  read from the server have a null base, take the unguarded branch at
  `sync.ts:337`, and are unaffected.

  The safe way to roll back is to drop the column *and* clear stale local queue
  entries, rather than dropping the column alone and watching the errors arrive.
- `050`: `DROP TABLE` the two new tables. They are empty on a fresh clinic unless
  perio/ortho data has been entered since.
- `051` and `052`: security changes. Prefer leaving them in place; they close
  real exposure. `052` in particular stops the public booking form from
  accepting rows for arbitrary tenant IDs.

## Open items this does not fix

- `manual_reminders` has no create-migration (step 1, section 3).
- The e2e suite is intentionally skipped on narrow viewports; three tests do not
  run at all in a 390x844 environment.
- The audit findings and their resolution status live in `docs/AUDIT-2026-09-30.md`.
