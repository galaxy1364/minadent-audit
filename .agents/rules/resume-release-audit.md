# Resume MinaDent pre-release audit

When the user says «ادامه» / "continue" (or anything about the release test/audit):
1. Read `audit-output/RELEASE_CHECKLIST.md` first. It holds the 100-item checklist, the RESUME POINTER and the evidence log.
2. Continue from the RESUME POINTER, then the first `[ ]`, `[~]` or `[!]` item.
3. Mark an item `[x]` only with real command output. Add it to the evidence log.
4. Update the RESUME POINTER after every few items so progress survives a timeout.
5. Never revert user's uncommitted work without asking.
