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

**Caveat seen 2026-09-28 and 2026-09-29 (minadent project):** the
`SUPABASE_DB_URL` secret's password is literally wrapped in square brackets,
e.g. `[Mehdi1364631]` — that is the raw secret value, not URL-escaping.
Passing the bracket-wrapped string as the password fails auth on every
region/port; stripping the leading `[` and trailing `]` before use succeeds.
Region for this project is `aws-1-eu-west-1.pooler.supabase.com:6543`, user
`postgres.<project-ref>`. So "password rejected" against a found tenant can
mean the secret has stray wrapping characters — strip `^\[|\]$` before
concluding the credential itself is wrong. Fallback that still works for DML
(not DDL) if the pooler truly is unreachable: the project's public anon key
against PostgREST (`<project>.supabase.co/rest/v1/...`) over HTTPS, if RLS
policies permit the anon role for the rows in question.
