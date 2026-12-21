# AGENTS.md — MinaDental Studio Permanent Governance Lock

Every AI agent and human engineer working on `minadent-aistudio` MUST read and follow the master engineering protocol before making changes or claiming completion:

- **Master Protocol**: `docs/engineering/MASTER_EXECUTION_PROTOCOL.md` (Protocol ID: `MD-ENG-MASTER-019`, Version `1.0`)
- **Project State**: `docs/engineering/PROJECT_STATE.md`
- **Bug Registry**: `docs/engineering/BUG_REGISTRY.md`
- **Test Evidence**: `docs/engineering/TEST_EVIDENCE.md`

## Non-Negotiable Core Rules
1. **ZERO CONTEXT LOSS**: Read `docs/engineering/MASTER_EXECUTION_PROTOCOL.md` and `docs/engineering/PROJECT_STATE.md` before starting any new task or continuation.
2. **NO FAKE PASS / NO FAKE TEST / NO FAKE EVIDENCE**: Never claim a test passed without actually running it and recording its exact command, exit code, counts, and timestamps.
3. **RED -> FIX -> GREEN**: For every bug, write a regression test against the real production module, prove it fails (RED), apply the root-cause fix, and prove it passes (GREEN) alongside full typecheck, lint, and build.
4. **NO PRODUCTION DATA TESTING**: Use synthetic isolated test data (`fake-indexeddb` / in-memory fixtures) for automated verification.
5. **HONEST BOUNDARIES**: Explicitly document every real limitation (e.g., sandbox has no `.git` history, no live production Supabase mutation, no physical iPhone/Android hardware).
6. **RESEARCH-FIRST 0-TO-100 MODULE BLUEPRINT LOCK (PERMANENT)**: Before designing or modifying ANY module (starting with the Dashboard, then Appointments, Patients, Treatments, Billing, Implants, Lab, etc.), the agent MUST FIRST:
   - Research current Iranian dental software workflows (e.g., `لبخند`, `طب‌نویس`, `سلامت‌نگار`) and top global dental/mobile UX benchmarks (including Liquid Glass two-layer architecture, haptics, animations, and role-based layouts).
   - Present a complete **0-to-100 blueprint** (what appears at first glance with minimal/zero scroll, exact quick actions, role visibility for Doctor / Secretary / Manager, and Iranian operational step order).
   - Wait for the user's explicit approval/choices **before** writing code to avoid rework.
   - Open every module/sheet at **100% full-screen** with smooth transitions, haptic feedback, and micro-sound cues (respecting `prefers-reduced-motion` and iOS/Android web limitations honestly).
