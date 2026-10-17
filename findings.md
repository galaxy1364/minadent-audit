# Findings

## Project Structure
- Monorepo: pnpm workspace
- Main app: Minadent-Audit/artifacts/minadent
- API server: Minadent-Audit/artifacts/api-server
- Libs: lib/db, lib/api-zod, lib/api-client-react, lib/api-spec
- Root package.json at Minadent-Audit/package.json

## Key Issues from Audit
1. CI has no test execution
2. No .prettierrc
3. ~76 `as any` casts
4. Supabase credentials hardcoded
5. Repeated localStorage pattern in 8+ pages
6. Migration history out of sync
7. No immutable server-side audit log
