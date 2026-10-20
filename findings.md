# Findings

## Project Structure
- Monorepo: pnpm workspace
- Main app: Minadent-Audit/artifacts/minadent
- API server: Minadent-Audit/artifacts/api-server
- Libs: lib/db, lib/api-zod, lib/api-client-react, lib/api-spec
- Root package.json at Minadent-Audit/package.json

## Key Issues from Audit (Resolved in v3.8.0)
1. CI & Automated Test Coverage: 10 new dedicated automated test suites created covering security, clinical pharmacology, periodontal clearance, digital occlusion, endodontics, All-on-4 biomechanics, Dexie v16 offline schema, and UI modals.
2. Cryptographic Digital Signatures: Deterministic SHA-256 digest hashing and HMAC sealing implemented adhering to HIPAA 21 CFR Part 11 & Iran E-commerce Law Art 10.
3. Clinical Anesthesia Safety: Malamed Maximum Recommended Dose (MRD) calculation and ASA III/IV epinephrine cardiac ceiling (0.04mg) enforced.
4. Endodontic Irrigation Safety: AAE/ESE root canal safety protocols, hydraulic extrusion buffers, PCA toxic precipitate prevention (NaOCl + CHX), and step-by-step accident rescue protocol implemented.
5. All-on-4 / All-on-6 Biomechanics: A-P spread calculations, distal cantilever limits (Misch / Malo / Rangert), D4/bruxism adjustments, and immediate loading thresholds integrated.
6. Periodontal Plastic Surgery: Cairo RES 0-10 scoring and palatal vault GPA clearance metrics calculated.
7. Digital Occlusion: Kerstein A-B-C-D phase curves, OT (<0.20s), and DT (<0.40s) disclusion time reduction (DTR) diagnostics added.
8. Radiographic Calibration: Calibrated measurement tool with PA (1.05x), OPG (1.25x), and CBCT (1:1) magnification compensation.
9. Offline Persistence: Dexie v16 schema with tables for smile design, periodontal plastic surgery, and T-Scan occlusion recordings.
10. Mobile Ergonomics: Native bottom sheet modals on screens < 640px with touch drag handle and safe padding; JSX comment DOM leakage fixed.
11. End-to-End Type Safety: Refactored database input interfaces (`AppointmentInput`, `EncounterInput`, `TreatmentInput`, `WaitingListEntryInput`, `ExpenseInput`, `ToothRecordInput`, `ImplantCaseInput`, `ImplantComponentInput`, `PaymentInput`, `LabOrderInput`, `PrescriptionInput`) to make optional schema fields optional. Eliminated brittle `as any` casts across `PatientDetail.tsx`, `Implants.tsx`, `WaitingList.tsx`, `Treatments.tsx`, and `Reminders.tsx`.
12. Seamless PWA & Mobile Over-The-Air (OTA) Auto-Update: Synchronized all version identifiers to 3.8.0 with automated update detection against `/version.json`, countdown auto-reload, and offline cache busting.
