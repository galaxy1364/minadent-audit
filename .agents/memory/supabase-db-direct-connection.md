---
name: Connecting directly to a project's external Supabase Postgres from the workspace shell
description: How to run migrations/psql against an external Supabase DB when the workspace has no IPv6 egress
---

The workspace shell has no IPv6 route, and Supabase's direct DB host
(`db.<ref>.supabase.co`) resolves to an IPv6-only address, so `psql`/raw
`pg` connections to it fail with an empty/opaque error (not a clear DNS or
auth error).

**Fix:** connect via Supabase's IPv4 Supavisor pooler instead:
`aws-<0 or 1>-<region>.pooler.supabase.com`, port `5432` (session) or `6543`
(transaction), user `postgres.<project-ref>` (not bare `postgres`), same DB
password. The AWS generation prefix (`aws-0-` vs `aws-1-`) and region aren't
knowable in advance — brute-force a handful of `aws-0-*`/`aws-1-*` region
combos with a short timeout per attempt; a wrong region gives "tenant/user
not found", a wrong password gives "password authentication failed", success
means both project and credentials are right.

**Why:** saves re-discovering the IPv6 dead-end and the pooler hostname/user
format from scratch next time a migration needs to be applied directly
against an external Supabase project from this environment.

**Caveat seen 2026-09-28 (minadent project):** finding the right
pooler region/tenant does not guarantee the DB password works — the
`SUPABASE_DB_URL` secret's password was rejected ("password authentication
failed") on the one region/tenant combo Supavisor did recognize, tested via
both `psql` and node's `pg` client. Treat "tenant found, password rejected"
as a real stale/rotated credential, not a connection-format bug — don't
keep retrying auth once tenant is confirmed. Fallback that still works for
DML (not DDL): the project's public anon key against PostgREST
(`<project>.supabase.co/rest/v1/...`) over HTTPS, if RLS policies permit the
anon role for the rows in question — port 443 egress works even when 5432
does not reach the direct host.
