---
name: Supabase anon-role RLS scoped by a hardcoded clinic_id is not real access control
description: Why "clinic_id = <constant>" RLS policies granted to anon are a critical PHI exposure in single-tenant Supabase apps, even though the anon key is meant to be public
---

A single-tenant app's temptation is: "the Supabase anon key is public by
design, and every row already belongs to the one clinic, so an RLS policy
like `USING (clinic_id = app_clinic_id())` (a hardcoded constant) is 'as
secure as auth-based access'." This is wrong whenever the app also has real
Supabase Auth login: the anon policy matches every row unconditionally, so
anyone holding the public anon key (already embedded in the client bundle)
can read/write all data via the raw REST API — completely bypassing login.
"Scoped by clinic_id" does nothing when clinic_id is a constant, not derived
from the caller's identity.

**Why:** found during a security audit — `runSastScan` flagged the anon key
as a "hardcoded secret," which looked like a false positive (anon keys are
meant to be public) but pointing a code reviewer/curl at the live database
with just that key proved it granted full unauthenticated CRUD on patient
records, payments, and prescriptions.

**How to apply:** before dismissing an anon-role RLS policy as "fine because
it's just the public anon key," check (1) does the app have a real
authenticated role with its own RBAC policies (if yes, anon access is likely
redundant legacy cruft, not a feature), and (2) does the anon policy's
`USING`/`WITH CHECK` clause depend only on a constant rather than a
caller-supplied credential. If both are true, the anon grant is very likely a
critical, silently-shippable vulnerability — verify with a raw `curl`/fetch
using just the anon key against the REST API before shipping the "no critical
findings" verdict in an audit.
