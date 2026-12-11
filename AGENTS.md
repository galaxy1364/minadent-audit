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
