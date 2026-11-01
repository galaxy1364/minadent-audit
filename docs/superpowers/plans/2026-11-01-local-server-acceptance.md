# Real local server acceptance loop — 2026-11-01

Scope: isolated local Docker Supabase, actual Auth/REST/Realtime and compiled UI; no production writes, no real patient data or provider sends. Canonical comprehensive policy remains unchanged.

- [x] Verify empty local database and Docker project identity; preserve clinic production.
- [x] Read-only schema catalogs; exclude external-provider function; transactionally initialize 52 tables and 152 public RLS policies. Do not replay legacy seed/destructive migrations.
- [x] Create eight independent synthetic accounts in two synthetic clinics; secrets outside repository.
- [x] Actual Auth/API negative/positive probes: 20 passed; private SDK broadcast and foreign/inactive denial: four passed.
- [x] Explicit test-owner role configuration; 126 module RPC decisions plus denied self-grant passed. This is parity testing, not per-table CRUD certification.
- [x] Actual owner/reception UI login, required-field rejection, patient create/confirmation and server readback. Preserve initial test-setup failures.
- [x] Reproduce broken UI realtime: 22 publication tables vs 33 app subscriptions, server system error. Review and apply named 066 locally only; positive rerun and independent review.
- [x] Reproduce refresh-after-read race MD-SYNC-067; corrected RED assertion then 33 focused tests GREEN. Independent review; preserve invalid initial probe separately.
- [x] Fresh local compiled UI: eight checks passed including network offline/online verification, no-reload catch-up and one independent persisted recovery record.
- [x] Complete final unit/browser/static checks and isolated 50k local capacity regression; actual outcomes and presentation-only follow-up are recorded in the report.
- [x] Persist evidence hashes, update draft PR only, run canonical comprehensive gate; no full-release approval inferred. Commit 4c07a3b was pushed and draft PR #4 updated; fresh gate remains denied.

Open: all per-table actions for all roles, inactive/expiry UI, multiwriter conflicts and duplicate financial writes, cloud restore/provider delivery, physical devices and native signing. Follow CLINIC-RULES.md; agreed financial rates and doctor/clinic independence are unchanged. Ruflo tools unavailable; repository-backed memory is used.

Continuation: the earlier Ruflo availability statement is historical. Pinned Ruflo 3.71.0 was installed outside app dependencies and registered as minadent-ruflo; real stdio discovery, structured memory readback across two processes and keyword routing passed. Semantic memory timed out and is not accepted. Added 49 real local patient API action checks and reran the eight-check two-browser loop; see RUFLO-CONTINUATION-FA.md. Other table/role actions and full comprehensive acceptance remain open.

Follow-up additions: CurrencyInput native label association (MD-UX-005/006), complete financial summary values (MD-UX-007), real implant create, real receipt-vs-doctor-work invariance, API-linked plans/installments/cheques/guarantee with UI readback. Original real clinical flow remains failed at the console guard because the local send-sms endpoint is unavailable; provider delivery is blocked. Physician settlement ledger and complete contract binding remain open.
