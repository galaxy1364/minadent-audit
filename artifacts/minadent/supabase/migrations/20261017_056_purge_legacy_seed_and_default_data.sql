-- Migration 20261017_056_purge_legacy_seed_and_default_data.sql
-- Purges legacy seeded demo patients, staff, inventory, cheques, and default procedure catalog.
-- Ensures the clinic database is 100% raw (zero dummy patients, zero default laboratories, zero default prices).

DELETE FROM patients WHERE id IN (
  'c0000001-0000-0000-0000-000000000007',
  'c0000001-0000-0000-0000-000000000008',
  'a1eebc99-9c0b-4ef8-bb6d-6bb9bd380a01',
  'a2eebc99-9c0b-4ef8-bb6d-6bb9bd380a02',
  'a3eebc99-9c0b-4ef8-bb6d-6bb9bd380a03',
  'a4eebc99-9c0b-4ef8-bb6d-6bb9bd380a04',
  'a5eebc99-9c0b-4ef8-bb6d-6bb9bd380a05',
  'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
);

DELETE FROM staff WHERE id::text LIKE 'e0000001-%';
DELETE FROM inventory_items WHERE id::text LIKE 'e0000002-%';
DELETE FROM inventory_categories WHERE id::text LIKE 'f0000001-%';
DELETE FROM prescriptions WHERE id::text LIKE 'f0000002-%';
DELETE FROM radiology_images WHERE id::text LIKE 'f0000003-%';
DELETE FROM cheques WHERE id::text LIKE 'f0000004-%';
DELETE FROM waiting_list WHERE id::text LIKE 'f0000005-%';
DELETE FROM expenses WHERE id::text LIKE 'f0000006-%';
DELETE FROM treatment_packages WHERE id::text LIKE 'f0000007-%';
DELETE FROM payment_plans WHERE id::text LIKE 'f0000008-%';
DELETE FROM installments WHERE id::text LIKE 'f0000009-%';
DELETE FROM insurance_claims WHERE id::text LIKE 'f000000a-%';

-- Purge seeded default procedures so the clinic starts with 0 default prices
DELETE FROM procedures WHERE code IN (
  'D001', 'D002', 'D003', 'D004',
  'P001', 'P002', 'P003',
  'R001', 'R002', 'R003', 'R004', 'R005', 'R006',
  'E001', 'E002', 'E003', 'E004', 'E005', 'E006', 'E007',
  'PR01', 'PR02', 'PR03', 'PR04', 'PR05', 'PR06', 'PR07', 'PR08', 'PR09', 'PR10', 'PR11', 'PR12', 'PR13',
  'C001', 'C002', 'C003', 'C004', 'C005',
  'S001', 'S002', 'S003', 'S004', 'S005', 'S006', 'S007',
  'I001', 'I002', 'I003', 'I004',
  'PE01', 'PE02', 'PE03',
  'K001', 'K002', 'K003', 'K004',
  'O001', 'O002', 'O003', 'O004', 'O005',
  'X001', 'X002', 'X003'
);
