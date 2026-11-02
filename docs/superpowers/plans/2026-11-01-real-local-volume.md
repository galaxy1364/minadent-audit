# Local SQL volume and actual role UI acceptance

Owner clarified: at least 1,000 records per core module first, then progressively increase concurrent users. No requirement to claim 1,000 simultaneous browser users from this local machine.

- [x] Guard localhost/Docker identity; isolate a new synthetic clinic and preserve all previous records.
- [x] Create actual Auth accounts across owner, manager, doctor, reception, assistant, laboratory and finance; explicitly configure test-only role defaults. Increased from 32 to 64 accounts as resource headroom allowed; manager constraint fixed locally.
- [x] Transactional capacity fixture: 50,000 patients; at least 1,000 appointments, treatments, receipts, plans, cheques, lab orders and implants; 5,000 installments and manual reminders. Ten additional 1,000-row module fixtures added. Twenty-nine independent selected integrity checks passed.
- [x] Actual login in all seven roles, selected allowed/denied paths, cold sync and search/calendar/financial tabs: 66 checks passed. Owner extended paths/cache/detail: 20 checks passed. This is selected interaction and rendering, not all role CRUD/lifecycles.
- [x] Gradual independent authenticated read concurrency (1, 4, 8, 16, 32, 64); all 43 sync-table reads and counts passed, 9,184 requests at the 64-account stage, p95 1,169.7 ms and p99 2,011.8 ms. API concurrency, not 64 browsers/physical users or financial-write acceptance.
- [x] Preserve failures and fix patient RLS/index, manager profile constraint, search preservation and treatment pagination/refresh under RED/GREEN tests; independent review found no actionable issues in these changes.
- [x] Run WebKit platform comparison and retain failure: Android emulation passed four checks; Windows and Linux WebKit cold-import acceptance failed the unchanged 90-second deadline. Linux extended diagnostics reached 42,000 patients at 158,449ms, encountered the dedicated 2GiB memory limit, and were stopped to preserve host headroom. This comparison is completed as investigation, not accepted capacity. No durability setting was weakened; physical devices remain untested.
- [x] Record identifiers, source fingerprint, evidence hashes and canonical release decision without reducing policy. Comprehensive release remains denied; unresolved cases stay failed/blocked.

Clinical records are synthetic. Fixture import is setup, not 50,000 form submissions. Reminder rows do not cause provider delivery; patient fixture phone numbers are absent and appointment reminders disabled. Financial rate agreements are unchanged. Physical devices, provider delivery, independent backup restore and hosted-server capacity remain separate.

Safeguards: only local URL 127.0.0.1:54321, Docker project minadent, no database reset/history replay, no modifications outside the generated clinic. Initial machine headroom about 2 GB; cap browser concurrency and stop load stages on resource exhaustion rather than asserting an untested capacity.
