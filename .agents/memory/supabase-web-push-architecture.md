---
name: Real Web Push (VAPID) from Supabase Edge Functions
description: Non-obvious deployment/key/authorization decisions for adding Web Push to a Supabase Edge Functions project
---

`npm:web-push` imports fine inside a Deno Edge Function — no need to
hand-roll VAPID/aes128gcm crypto. Share sending code via a
`supabase/functions/_shared/` folder; `functions deploy --use-api`
uploads it alongside each function that imports it by relative path.

VAPID private key + subject are Edge Function secrets (`supabase secrets
set`, same mechanism as other provider keys). The VAPID *public* key is
not sensitive and can live in client source/env directly.

**Why:** a push subscription can be handed content containing PHI/clinical
detail. A valid Supabase Auth session is not sufficient authorization to
subscribe or to trigger a send — verify the caller also holds the
relevant RBAC module permission (e.g. via a `has_module_permission`-style
SECURITY DEFINER function), both in the table's RLS policy and again
server-side in any Edge Function that sends on demand. Checking auth alone
let any authenticated account (not just real clinic staff) opt in to or
trigger clinic-wide notifications in an earlier revision of this work.
