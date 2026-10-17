# خلاصه Git Diff تغییرات فاز A
## ENA DENTAL AUDIT (MINADENT v1.236.72)

تمام تغییرات به صورت یکپارچه، بدون اطلاعات حساس، کلید یا توکن به شرح زیر است:

```diff
diff --git a/artifacts/minadent/src/lib/demoData.ts b/artifacts/minadent/src/lib/demoData.ts
--- a/artifacts/minadent/src/lib/demoData.ts
+++ b/artifacts/minadent/src/lib/demoData.ts
@@ -18,1 +18,1 @@
-export const DEMO_CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
+export const DEMO_CLINIC_ID = '00000000-0000-4000-a000-000000000000'

diff --git a/artifacts/minadent/src/lib/demoMode.ts b/artifacts/minadent/src/lib/demoMode.ts
--- a/artifacts/minadent/src/lib/demoMode.ts
+++ b/artifacts/minadent/src/lib/demoMode.ts
@@ -40,6 +40,13 @@ export const DEMO_SUPABASE_URL = 'http://demo.supabase.invalid'
+export const DEMO_DB_NAME = 'minadent_sandbox_test'
+export const PROD_DB_NAME = 'minadent'
+
+export function getActiveDatabaseName(): string {
+  return isDemoMode() ? DEMO_DB_NAME : PROD_DB_NAME
+}
+
@@ -104,4 +111,9 @@ export function installDemoNetworkGuard(): void {
+    if (url.includes('/functions/v1/')) {
+      // Mock Edge Functions (SMS, payments, notifications) to prevent any external outbound traffic
+      return jsonResponse({ success: true, message: 'Sandbox mock response' }, 200)
+    }
@@ -156,2 +168,3 @@ export async function seedDemoData(): Promise<void> {
-    const req = indexedDB.open('minadent')
+    const dbName = getActiveDatabaseName()
+    const req = indexedDB.open(dbName)

diff --git a/artifacts/minadent/src/lib/db.ts b/artifacts/minadent/src/lib/db.ts
--- a/artifacts/minadent/src/lib/db.ts
+++ b/artifacts/minadent/src/lib/db.ts
@@ -11,4 +11,5 @@ import type { PatientPolicy } from './insurance'
+import { getActiveDatabaseName } from './demoMode'
@@ -109,1 +110,1 @@ class MinadentDB extends Dexie {
-    super('minadent')
+    super(getActiveDatabaseName())

diff --git a/artifacts/minadent/src/lib/sync.ts b/artifacts/minadent/src/lib/sync.ts
--- a/artifacts/minadent/src/lib/sync.ts
+++ b/artifacts/minadent/src/lib/sync.ts
@@ -1,4 +1,5 @@
 import { supabase, CLINIC_ID } from './supabase'
+import { isDemoMode } from './demoMode'
@@ -522,3 +523,9 @@ async function fullSync(): Promise<SyncResult> {
+    if (isDemoMode()) {
+      currentStatus = 'online'
+      notify()
+      return { success: true, pushed: 0, pulled: 0, errors: [] }
+    }

diff --git a/artifacts/minadent/src/lib/realtimeSync.ts b/artifacts/minadent/src/lib/realtimeSync.ts
--- a/artifacts/minadent/src/lib/realtimeSync.ts
+++ b/artifacts/minadent/src/lib/realtimeSync.ts
@@ -22,4 +22,5 @@ import { supabase, CLINIC_ID, hasSupabaseCredentials, DEFAULT_SUPABASE_ANON_KEY
+import { isDemoMode } from './demoMode'
@@ -351,3 +352,7 @@ export function initRealtimeSync(): () => void {
+  if (isDemoMode()) {
+    return () => stopRealtimeSync()
+  }

diff --git a/artifacts/minadent/src/main.tsx b/artifacts/minadent/src/main.tsx
--- a/artifacts/minadent/src/main.tsx
+++ b/artifacts/minadent/src/main.tsx
@@ -54,2 +54,2 @@ window.addEventListener('error', (event) => {
-if ('serviceWorker' in navigator) {
+if ('serviceWorker' in navigator && !isDemoMode()) {
```
