---
name: Deploying Supabase Edge Functions without a pre-configured CLI/Docker network
description: How to deploy Edge Functions and register pg_cron jobs from a workspace with no Supabase CLI login and restricted container DNS
---

**Deploying functions:** `npx --yes supabase@latest functions deploy <name> --project-ref <ref> --no-verify-jwt` requires
`SUPABASE_ACCESS_TOKEN` (a personal access token from the Supabase account, not the
service role key) in the environment. Plain `functions deploy` bundles inside a local
Docker container, which fails here with `dns error: failed to lookup address
information: Temporary failure in name resolution` for any function importing from
`jsr:` or `esm.sh` — the container can't resolve external hosts in this workspace.
Add `--use-api` to bundle server-side instead of via local Docker; it works even
when functions have remote imports.

**Registering pg_cron jobs that call Edge Functions:** a `SECURITY DEFINER` trigger
function run by pg_cron has no HTTP request context, so it needs the project URL +
service role key available inside Postgres itself. `ALTER DATABASE ... SET
app.settings.*` (a custom GUC) fails with "permission denied to set parameter" —
the managed `postgres` role on Supabase is not a real superuser. Use Supabase Vault
instead: `vault.create_secret(secret, name, description)` to store, then
`SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = '...'` to read
inside the trigger function. Works with the same non-superuser role.

**Connecting to the DB to run this directly:** see
`supabase-db-direct-connection.md` for the IPv6/pooler workaround needed to reach
the database from this workspace's shell at all.
