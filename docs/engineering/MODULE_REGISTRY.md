# MODULE REGISTRY — MinaDental Studio (`minadent-aistudio` v3.8.250)

> Governance: `MD-ENG-MASTER-019` (`GATE-004` Compliance). Every route and module is tracked below.

| Module ID | Module Name | Route | Primary Source File(s) | Allowed Built-in Roles (`permissions.ts`) | Audit Status |
|---|---|---|---|---|---|
| `MOD-01` | Dashboard | `/` | `src/pages/Dashboard.tsx`, `src/pages/DoctorDashboard.tsx` | All authenticated roles (RBAC-scoped sections) | `AUDIT_OPEN` |
| `MOD-02` | Patients Directory | `/patients` | `src/pages/Patients.tsx`, `src/components/MobilePatientsDemo.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist` | `AUDIT_OPEN` |
| `MOD-03` | Patient Detail | `/patients/:id` | `src/pages/PatientDetail.tsx` | Same as `/patients` | `AUDIT_OPEN` |
| `MOD-04` | Appointments | `/appointments` | `src/pages/Appointments.tsx`, `src/components/MultiChairGrid.tsx`, `src/components/AppointmentNestedDetailDrawer.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist` | `AUDIT_OPEN` |
| `MOD-05` | Calendar | `/calendar` | `src/pages/Calendar.tsx`, `src/components/PersianCalendar.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist, lab_technician` | `AUDIT_OPEN` |
| `MOD-06` | Waiting List | `/waiting-list` | `src/pages/WaitingList.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist` | `AUDIT_OPEN` |
| `MOD-07` | Treatments & Dental Chart | `/treatments` | `src/pages/Treatments.tsx`, `src/components/DentalChart.tsx`, `src/components/ToothArchSelect.tsx`, `src/components/TreatmentNestedDetailDrawer.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist` | `AUDIT_OPEN` |
| `MOD-08` | Billing, Cheques & Installments | `/billing` | `src/pages/Billing.tsx`, `src/components/DentifyProPaymentModal.tsx`, `src/components/DentifyProInvoiceModal.tsx`, `src/lib/finance.ts`, `src/lib/chequeValidation.ts` | `owner, manager, receptionist, accountant` | `AUDIT_OPEN` |
| `MOD-09` | Doctor Shares | `/doctor-shares` | `src/pages/DoctorShares.tsx`, `src/lib/doctorShare.ts`, `src/lib/doctorShareLedgerEngine.ts` | `owner, manager, doctor, accountant` | `AUDIT_OPEN` |
| `MOD-10` | Laboratory | `/laboratory` | `src/pages/Laboratory.tsx`, `src/components/LabOrderNestedDetailDrawer.tsx`, `src/components/DentifyProLabWorkOrderModal.tsx` | `owner, manager, doctor, receptionist, lab_technician` | `AUDIT_OPEN` |
| `MOD-11` | Implants | `/implants` | `src/pages/Implants.tsx`, `src/components/ImplantNestedDossierDrawer.tsx`, `src/components/ImplantCostItemsEditor.tsx`, `src/components/DentifyProImplantProtocolModal.tsx` | `owner, manager, doctor, receptionist, lab_technician` | `AUDIT_OPEN` |
| `MOD-12` | Insurance | `/insurance` | `src/pages/Insurance.tsx`, `src/components/InsurancePanel.tsx` | `owner, manager, receptionist, accountant` | `AUDIT_OPEN` |
| `MOD-13` | Inventory | `/inventory` | `src/pages/Inventory.tsx`, `src/components/BarcodeScanner.tsx` | `owner, manager` | `AUDIT_OPEN` |
| `MOD-14` | Prescriptions | `/prescriptions` | `src/pages/Prescriptions.tsx`, `src/components/DentifyProPrescriptionModal.tsx` | `owner, manager, doctor` | `AUDIT_OPEN` |
| `MOD-15` | Radiology | `/radiology` | `src/pages/Radiology.tsx`, `src/components/DentalRadiologyViewer.tsx`, `src/components/DocumentScannerModal.tsx` | `owner, manager, doctor` | `AUDIT_OPEN` |
| `MOD-16` | Staff & HR | `/staff` | `src/pages/Staff.tsx` | `owner, manager` | `AUDIT_OPEN` |
| `MOD-17` | Reports & Analytics | `/reports` | `src/pages/Reports.tsx`, `src/components/CashFlowChart.tsx` | `owner, manager, doctor, accountant` | `AUDIT_OPEN` |
| `MOD-18` | Reminders & Clinical Alarms | `/reminders` | `src/pages/Reminders.tsx`, `src/components/ReminderNestedDetailDrawer.tsx`, `src/components/ClinicalAlarmCenter.tsx` | `owner, manager, doctor, receptionist, assistant, hygienist, lab_technician, accountant` | `AUDIT_OPEN` |
| `MOD-19` | SMS & Campaigns | `/sms` | `src/pages/SMS.tsx`, `src/components/DentifyProSmsSettingsModal.tsx`, `src/components/DentifyProCampaignsModal.tsx` | `owner, manager, receptionist` | `AUDIT_OPEN` |
| `MOD-20` | Archive & Audit Export | `/archive` | `src/pages/Archive.tsx` | `owner, manager, receptionist, accountant` (action-gated) | `AUDIT_OPEN` |
| `MOD-21` | Personal Finance | `/personal-finance` | `src/pages/PersonalFinance.tsx` | `owner, accountant` | `AUDIT_OPEN` |
| `MOD-22` | Settings, RBAC & Sync Queue | `/settings` | `src/pages/Settings.tsx`, `src/components/AppLockScreen.tsx` | All authenticated roles (section-gated) | `AUDIT_OPEN` |
| `MOD-23` | Public Booking & Waiting Room | `/book`, `/waiting-room` | `src/pages/PublicBooking.tsx`, `src/components/DentifyProSelfBookingModal.tsx`, `src/pages/WaitingRoomDisplay.tsx` | Public / Lounge Display | `AUDIT_OPEN` |
| `MOD-24` | Core Shell, Auth, Sync & Mobile PWA | Global | `src/components/Layout.tsx`, `src/lib/auth.ts`, `src/lib/api.ts`, `src/lib/sync.ts`, `public/sw.js`, `public/boot-watchdog.js` | Global | `AUDIT_OPEN` |
