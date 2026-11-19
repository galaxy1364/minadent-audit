/**
 * Demo-mode fixture data — one invented clinic with a full trail behind it.
 *
 * Deliberately separate from the app so it can be code-split: `demoMode.ts`
 * imports this with a dynamic `import()`, so none of these rows are in the
 * main bundle that a real clinic user downloads. Only someone who explicitly
 * opens `?demo=1` pays for it.
 *
 * Every name, national ID and phone number here is invented. The patient is
 * «علی محمدی», not anyone from the live clinic.
 *
 * Dates are relative to whenever it is loaded, never hard-coded: much of what
 * the app shows is "today", "this month", "overdue", so a fixture pinned to a
 * fixed past date makes every dashboard read zero and hides what those screens
 * do when they actually have something to draw.
 */

export const DEMO_CLINIC_ID = '00000000-0000-4000-a000-000000000000'

export const DEMO_OWNER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'owner@minadent.test',
  password: 'demo-password',
  full_name: 'مهدی (مدیر)',
  role: 'owner',
}

const TODAY = new Date()
const iso = (d: Date) => d.toISOString()
const ymd = (d: Date) => d.toISOString().slice(0, 10)
const plusDays = (n: number) => new Date(TODAY.getTime() + n * 86_400_000)
const NOW = iso(TODAY)
export const DEMO_TODAY_YMD = ymd(TODAY)

function base(id: string) {
  return { id, clinic_id: DEMO_CLINIC_ID, created_at: NOW, updated_at: NOW, sync_version: 1 }
}

export function demoSession() {
  return {
    access_token: 'demo-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    // Far enough out that supabase-js never tries to refresh it — a refresh
    // would be a request the network guard has to answer, and there is no
    // reason to exercise that path in demo mode.
    expires_at: Math.floor(Date.now() / 1000) + 86400,
    refresh_token: 'demo-refresh-token',
    user: {
      id: DEMO_OWNER.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: DEMO_OWNER.email,
      app_metadata: { provider: 'email' },
      user_metadata: {},
      created_at: new Date().toISOString(),
    },
  }
}

export const DEMO_OWNER_ROW = {
  id: DEMO_OWNER.id,
  clinic_id: DEMO_CLINIC_ID,
  full_name: DEMO_OWNER.full_name,
  role: DEMO_OWNER.role,
  doctor_id: null,
  is_active: true,
}

/** One patient with a full trail: appointment, encounter, treatments, lab order, payment, balance. */
export function demoData() {
  const doctorId = '22222222-2222-4222-8222-222222222222'
  const patientId = '33333333-3333-4333-8333-333333333333'
  const encounterId = '44444444-4444-4444-8444-444444444444'
  const labId = '55555555-5555-4555-8555-555555555555'
  const unitId = '66666666-6666-4666-8666-666666666666'

  return {
    ids: { doctorId, patientId, encounterId, labId, unitId },
    rows: {
      doctors: [
        {
          ...base(doctorId),
          user_id: null,
          staff_id: null,
          name: 'دکتر سارا رضایی',
          specialty: 'ترمیمی',
          license_number: 'D-1001',
          color: '#7c3aed',
          is_active: true,
        },
      ],
      units: [{ ...base(unitId), name: 'یونیت ۱', number: 1, is_active: true }],
      patients: [
        {
          ...base(patientId),
          national_id: '0012345678',
          first_name: 'علی',
          last_name: 'محمدی',
          phone: '09121234567',
          phone2: null,
          email: null,
          birth_date: '1990-05-20',
          gender: 'male',
          address: 'تهران',
          medical_history: null,
          allergies: 'پنی‌سیلین',
          insurance_info: null,
          notes: null,
          avatar_url: null,
          is_active: true,
          file_number: 'MD-1000',
          file_number_manual: false,
          file_number_assigned_at: NOW,
          blood_type: 'O+',
          medications: null,
          medical_conditions: null,
          credit_limit: null,
          referral_source: null,
          vip_level: 0,
          tags: null,
          city: 'تهران',
          province: 'تهران',
          postal_code: null,
          insurance_number: '1402-98412',
          primary_doctor_id: doctorId,
        },
        {
          ...base('33333333-3333-4333-8333-333333333334'),
          national_id: '0023456789',
          first_name: 'مریم',
          last_name: 'رضوی',
          phone: '09123456789',
          phone2: null,
          email: 'm.razavi@example.ir',
          birth_date: '1987-11-12',
          gender: 'female',
          address: 'تهران، سعادت‌آباد، بلوار دریا',
          medical_history: 'حساسیت فصلی خفیف',
          allergies: 'ندارد',
          insurance_info: 'تامین اجتماعی + تکمیلی دانا',
          notes: 'درمان ایمپلنت و روکش زیرکونیا',
          avatar_url: null,
          is_active: true,
          file_number: 'MD-1001',
          file_number_manual: false,
          file_number_assigned_at: NOW,
          blood_type: 'A+',
          medications: null,
          medical_conditions: null,
          credit_limit: null,
          referral_source: 'معرفی بیماران',
          vip_level: 1,
          tags: ['VIP', 'ایمپلنت'],
          city: 'تهران',
          province: 'تهران',
          postal_code: '1998145632',
          insurance_number: '1403-44210',
          primary_doctor_id: doctorId,
        },
        {
          ...base('33333333-3333-4333-8333-333333333335'),
          national_id: '0034567890',
          first_name: 'حسین',
          last_name: 'کریمی',
          phone: '09129876543',
          phone2: null,
          email: null,
          birth_date: '1979-03-04',
          gender: 'male',
          address: 'تهران، جردن، خیابان ناهید',
          medical_history: 'کنترل فشار خون',
          allergies: 'لیدوکائین با اپی‌نفرین بالا',
          insurance_info: 'بیمه البرز',
          notes: 'عصب‌کشی و بازسازی کامل فک بالا',
          avatar_url: null,
          is_active: true,
          file_number: 'MD-1002',
          file_number_manual: false,
          file_number_assigned_at: NOW,
          blood_type: 'B+',
          medications: 'لوزارتان ۲۵',
          medical_conditions: 'فشار خون کنترل‌شده',
          credit_limit: null,
          referral_source: 'اینستاگرام کلینیک',
          vip_level: 0,
          tags: ['اندو'],
          city: 'تهران',
          province: 'تهران',
          postal_code: '1915678431',
          insurance_number: '1403-77891',
          primary_doctor_id: doctorId,
        },
      ],
      procedures: [
        {
          ...base('77777777-7777-4777-8777-777777777771'),
          code: 'D2140',
          name: 'ترمیم یک سطحی',
          category: 'restorative',
          default_price: 3_000_000,
          description: null,
          is_active: true,
        },
        {
          ...base('77777777-7777-4777-8777-777777777772'),
          code: 'D2750',
          name: 'روکش',
          category: 'prosthetic',
          default_price: 12_000_000,
          description: null,
          is_active: true,
        },
      ],
      appointments: [
        {
          ...base('88888888-8888-4888-8888-888888888881'),
          patient_id: patientId,
          doctor_id: doctorId,
          unit_id: unitId,
          date: ymd(TODAY),
          start_time: '10:00',
          end_time: '10:30',
          status: 'scheduled',
          type: 'treatment',
          notes: null,
          duration_minutes: 30,
          reminder_sent: false,
          created_by: null,
          last_reminder_sent: null,
          reminder_count: 0,
          reminder_enabled: true,
          booking_source: 'clinic',
          confirmed_at: null,
          confirmed_by: null,
          estimated_fee: 3_000_000,
        },
      ],
      encounters: [
        {
          ...base(encounterId),
          patient_id: patientId,
          doctor_id: doctorId,
          appointment_id: null,
          encounter_date: ymd(TODAY),
          chief_complaint: 'درد دندان',
          diagnosis: 'پوسیدگی',
          treatment_plan: null,
          notes: null,
          status: 'in_progress',
          total_amount: 15_000_000,
          paid_amount: 5_000_000,
          discount_amount: 0,
          created_by: null,
        },
      ],
      treatments: [
        {
          ...base('99999999-9999-4999-8999-999999999991'),
          encounter_id: encounterId,
          patient_id: patientId,
          doctor_id: doctorId,
          tooth_number: '11',
          tooth_surface: 'M',
          procedure_code: 'D2140',
          procedure_name: 'ترمیم یک سطحی',
          description: null,
          quantity: 1,
          unit_price: 3_000_000,
          discount: 0,
          total_price: 3_000_000,
          lab_id: null,
          lab_cost: null,
          status: 'completed',
          notes: null,
          procedure_category: 'restorative',
          doctor_share: null,
          doctor_share_calculated: false,
        },
        {
          ...base('99999999-9999-4999-8999-999999999992'),
          encounter_id: encounterId,
          patient_id: patientId,
          doctor_id: doctorId,
          tooth_number: '46',
          tooth_surface: null,
          procedure_code: 'D2750',
          procedure_name: 'روکش',
          description: null,
          quantity: 1,
          unit_price: 12_000_000,
          discount: 0,
          total_price: 12_000_000,
          lab_id: labId,
          lab_cost: 2_000_000,
          status: 'planned',
          notes: null,
          procedure_category: 'prosthetic',
          doctor_share: null,
          doctor_share_calculated: false,
        },
      ],
      payments: [
        {
          ...base('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
          patient_id: patientId,
          encounter_id: encounterId,
          implant_case_id: null,
          treatment_id: null,
          doctor_id: doctorId,
          amount: 5_000_000,
          payment_method: 'cash',
          reference: null,
          notes: null,
          status: 'completed',
          payment_date: ymd(TODAY),
          created_by: null,
        },
      ],
      staff: [
        {
          ...base('dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
          full_name: 'دکتر سارا رضایی',
          role: 'doctor',
          phone: '09120000000',
          email: null,
          hire_date: ymd(plusDays(-400)),
          salary: null,
          is_active: true,
          is_doctor: true,
          share_percentage: 40,
          share_type: 'percentage',
          fixed_share_amount: null,
          specialty: 'ترمیمی',
          license_number: 'D-1001',
          is_clinic_owner: false,
        },
      ],
      laboratories: [
        {
          ...base(labId),
          name: 'لابراتوار پارس',
          phone: '02188888888',
          address: null,
          contact_person: null,
          notes: null,
          is_active: true,
        },
      ],
      lab_orders: [
        {
          ...base('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'),
          lab_id: labId,
          patient_id: patientId,
          doctor_id: doctorId,
          encounter_id: encounterId,
          work_type: 'روکش زیرکونیا',
          tooth_number: '46',
          tooth_surface: null,
          shade: 'A2',
          material: 'زیرکونیا',
          notes: null,
          status: 'sent',
          stage: 'sent_to_courier',
          sent_at: iso(plusDays(-3)),
          deadline: ymd(plusDays(4)),
          received_at: null,
          cost: 2_000_000,
        },
      ],
      tooth_records: [
        {
          ...base('cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
          patient_id: patientId,
          tooth_number: '11',
          condition: 'filled',
          surfaces: 'M',
          is_missing: false,
          is_implant: false,
          notes: null,
        },
        {
          ...base('cccccccc-cccc-4ccc-8ccc-ccccccccccc2'),
          patient_id: patientId,
          tooth_number: '46',
          condition: 'decayed',
          surfaces: 'O',
          is_missing: false,
          is_implant: false,
          notes: null,
        },
      ],
    } as Record<string, any[]>,
  }
}
