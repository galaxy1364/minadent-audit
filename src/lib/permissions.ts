/**
 * Role-based access control.
 *
 * Every staff row in `users.role` must be one of ROLES below. The admin
 * (owner) sets each staff member's role when creating their account; this
 * map controls which modules/routes that role can see and open.
 */

/**
 * MOD-FIX-017 | یک واژگان نقش برای کل برنامه
 *
 * `Staff.tsx` ده نقش داشت و این فایل شش‌تا، با فقط چهار مورد مشترک.
 * هر کارمندی با نقشی که فقط در فهرست کارکنان بود — مدیر، تکنسین
 * لابراتوار، بهداشتکار — به `canAccess` می‌رسید، در هیچ نقشه‌ای پیدا
 * نمی‌شد، و **فقط داشبورد** می‌گرفت.
 *
 * At the time this was written the live clinic had five staff and three
 * of them held such a role, so three of five people could open nothing.
 * The two vocabularies each looked complete on their own, which is why
 * neither read as wrong.
 *
 * Values match what `staff.role` already stores, so no data changes.
 * Non-clinical roles are listed explicitly with dashboard-only access
 * rather than left out — an omission reads as an oversight, a deliberate
 * empty list reads as a decision.
 */
export const ROLES = {
  owner: 'مدیر کلینیک',
  manager: 'مدیر',
  doctor: 'پزشک',
  receptionist: 'پذیرش',
  assistant: 'دستیار دندانپزشک',
  hygienist: 'بهداشتکار',
  lab_technician: 'تکنسین لابراتوار',
  accountant: 'حسابدار',
  cleaner: 'نظافتچی',
  security: 'نگهبان',
  other: 'سایر',
} as const

// Mirrors Layout's REQUIRE_LOGIN flag: while login is disabled, nobody has
// a role yet, so role-based restrictions must not block navigation either.
export const REQUIRE_LOGIN = true

export type Role = keyof typeof ROLES

const ALL_PATHS = [
  '/',
  '/patients',
  '/appointments',
  '/treatments',
  '/billing',
  '/doctor-shares',
  '/laboratory',
  '/implants',
  '/insurance',
  '/inventory',
  '/prescriptions',
  '/radiology',
  '/staff',
  '/reports',
  '/waiting-list',
  '/settings',
  '/archive',
  '/calendar',
  '/personal-finance',
  '/sms',
  '/reminders',
  '/roadmap',
]

/** Route path prefixes each role is allowed to open. '/' always included. */
const ROLE_ACCESS: Record<Role, string[]> = {
  owner: ALL_PATHS,
  // A manager runs the clinic day to day but is not its owner. Everything
  // except the owner's private books.
  manager: ALL_PATHS.filter((p) => p !== '/personal-finance'),
  // Doctors need treatments, implants, lab, prescriptions, radiology, and REMINDERS
  // for post-op follow-ups, suture removals, and implant stages.
  doctor: [
    '/',
    '/patients',
    '/appointments',
    '/treatments',
    '/prescriptions',
    '/radiology',
    '/implants',
    '/laboratory',
    '/waiting-list',
    '/reports',
    '/doctor-shares',
    '/settings',
    '/calendar',
    '/reminders',
    '/roadmap',
  ],
  // Receptionists manage front-desk scheduling, patients, billing, lab couriers/shelving,
  // implant scheduling/payments, waiting-list, insurance, reminders, calendar, and SMS.
  receptionist: [
    '/',
    '/patients',
    '/appointments',
    '/treatments',
    '/billing',
    '/laboratory',
    '/implants',
    '/waiting-list',
    '/insurance',
    '/archive',
    '/settings',
    '/calendar',
    '/sms',
    '/reminders',
    '/roadmap',
  ],
  assistant: [
    '/',
    '/patients',
    '/appointments',
    '/treatments',
    '/waiting-list',
    '/reminders',
    '/settings',
    '/calendar',
    '/roadmap',
  ],
  hygienist: [
    '/',
    '/patients',
    '/appointments',
    '/treatments',
    '/waiting-list',
    '/reminders',
    '/settings',
    '/calendar',
    '/roadmap',
  ],
  lab_technician: ['/', '/laboratory', '/implants', '/reminders', '/settings', '/calendar'],
  accountant: ['/', '/billing', '/doctor-shares', '/insurance', '/reports', '/archive', '/settings', '/personal-finance', '/reminders'],
  // Present on the payroll, not users of the clinical system. Listed so
  // the absence is a decision rather than a gap.
  cleaner: ['/'],
  security: ['/'],
  other: ['/'],
}

function normalizePathForRbac(rawPath: string): string {
  const withoutQuery = rawPath.split(/[?#]/)[0] || '/'
  const parts = withoutQuery.split('/')
  const resolved: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') {
      resolved.pop()
      continue
    }
    resolved.push(part)
  }
  return '/' + resolved.join('/')
}

function resolveAllowedPathsForRole(role: string): string[] | null {
  const builtin = Object.prototype.hasOwnProperty.call(ROLE_ACCESS, role) ? ROLE_ACCESS[role as Role] : null
  // Owner is always guaranteed full access to ALL_PATHS — a legacy DB override
  // saved before a new module shipped (such as /doctor-shares) must never lock
  // the clinic owner out of a built-in module.
  if (role === 'owner') return [...ALL_PATHS]

  const override =
    permissionOverrides && Object.prototype.hasOwnProperty.call(permissionOverrides, role)
      ? permissionOverrides[role]
      : undefined
  if (!override) return builtin ? [...builtin] : null

  // Auto-inherit newly added '/doctor-shares' for roles whose default access
  // includes it and whose saved override already grants '/billing' or '/reports'.
  if (
    builtin?.includes('/doctor-shares') &&
    !override.includes('/doctor-shares') &&
    (override.includes('/billing') || override.includes('/reports'))
  ) {
    return [...override, '/doctor-shares']
  }
  return [...override]
}

export function canAccess(role: string | null | undefined, path: string): boolean {
  if (!REQUIRE_LOGIN) return true
  const normalized = normalizePathForRbac(path)
  if (!role) return normalized === '/'
  const allowed = resolveAllowedPathsForRole(role)
  if (!allowed) return normalized === '/' // unknown role (no override loaded yet, not a built-in): dashboard only
  if (normalized === '/') return true
  // patient detail route
  if (normalized.startsWith('/patients/')) return allowed.includes('/patients')
  return allowed.includes(normalized)
}

export function allowedPaths(role: string | null | undefined): string[] {
  if (!role) return ['/']
  return resolveAllowedPathsForRole(role) ?? ['/']
}

export function roleLabel(role: string | null | undefined): string {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLES, role)) return 'کاربر'
  return ROLES[role as Role]
}

// ── Database-backed permission overrides ────────────────────────────────
// canAccess() stays synchronous (it's called during render, on every
// route/nav-item check) by reading from an in-memory map that's populated
// once — via loadRolePermissionOverrides() in api.ts — from the
// role_permissions table. Until that map is loaded (first paint, or
// offline before the initial sync), or for a role it has no entry for,
// canAccess() falls straight back to the hardcoded ROLE_ACCESS/ALL_PATHS
// above. This is the safety net that makes it impossible for a half-loaded
// permissions table to lock a real role out of the whole app.
let permissionOverrides: Record<string, string[]> | null = null

export function setPermissionOverrides(overrides: Record<string, string[]> | null): void {
  permissionOverrides = overrides
}

export function getAllModulePaths(): string[] {
  return [...ALL_PATHS]
}

/**
 * MOD-FIX-019 | مجوز داخل صفحه‌ی تنظیمات
 *
 * `/settings` برای هر شش نقشِ بالینی باز است، و باید باشد — ظاهر، لرزش و
 * قفل امنیتی تنظیمات شخصیِ خودِ کاربرند و هیچ‌کس نباید برای عوض کردن
 * تمشان از مدیر اجازه بگیرد.
 *
 * ولی همان صفحه چهارده بخش دارد، و میان آن‌ها **«دسترسی نقش‌ها»** است.
 * یعنی یک دستیار می‌توانست تنظیمات را باز کند و مجوزهای خودش را عوض
 * کند — و قیمت‌ها را، و پشتیبان را، و گزارش فعالیت‌ها را ببیند.
 *
 * With two staff this was theoretical. Mehdi is adding doctors,
 * receptionists, assistants and lab technicians, and at that size a
 * settings page with no internal boundary is not a settings page, it is
 * an unlocked door with fourteen rooms behind it.
 *
 * Route-level access alone cannot express this: the answer is not
 * «may they open Settings» but «which parts».
 */
export type SettingsSection =
  | 'general'
  | 'doctors'
  | 'procedures'
  | 'backup'
  | 'appearance'
  | 'haptics'
  | 'app_lock'
  | 'file_number'
  | 'packages'
  | 'categories'
  | 'errors'
  | 'audit'
  | 'rbac'
  | 'failed_sync'
  | 'devices'
  | 'pos'

/** تنظیمات شخصیِ خودِ کاربر — همه، بدون استثنا. */
const PERSONAL: SettingsSection[] = ['appearance', 'haptics', 'app_lock']

/** پیکربندی کلینیک — تصمیم کسب‌وکار. */
const CLINIC_CONFIG: SettingsSection[] = [
  'general',
  'doctors',
  'procedures',
  'packages',
  'categories',
  'file_number',
  'pos',
]

/** داده و امنیت — فقط مالک. یک پشتیبان یا تغییر نقش، برگشت‌ناپذیر است. */
const OWNER_ONLY: SettingsSection[] = ['backup', 'rbac', 'audit']

/**
 * دستگاه‌های ثبت‌شده برای اعلان‌های Push کل کلینیک — دیدن و لغو دسترسی هر
 * دستگاه (نه فقط دستگاه خودِ کاربر). مثل rbac یک اقدام مدیریتیِ برگشت‌ناپذیر
 * است (لغو یعنی آن گوشی دیگر هشدار نوبت/یادآوری دریافت نمی‌کند)، اما چون
 * مدیر (manager) هم مسئول رسیدگی روزمره به کارکنان و گوشی‌های گم‌شده است،
 * برخلاف rbac به او هم داده می‌شود، نه فقط مالک.
 */
const PUSH_DEVICES: SettingsSection[] = ['devices']

/**
 * هرکس که رکورد می‌سازد باید بتواند ببیند کدام رکوردش به سرور نرسیده.
 * پنهان کردنش یعنی داده‌ی گیرکرده بی‌صدا بماند.
 */
const SYNC: SettingsSection[] = ['failed_sync']

const SETTINGS_ACCESS: Record<Role, SettingsSection[]> = {
  owner: [...PERSONAL, ...CLINIC_CONFIG, ...OWNER_ONLY, ...PUSH_DEVICES, ...SYNC, 'errors'],
  manager: [...PERSONAL, ...CLINIC_CONFIG, ...PUSH_DEVICES, ...SYNC, 'errors'],
  doctor: [...PERSONAL, ...SYNC],
  receptionist: [...PERSONAL, ...SYNC],
  assistant: [...PERSONAL, ...SYNC],
  hygienist: [...PERSONAL, ...SYNC],
  lab_technician: [...PERSONAL, ...SYNC],
  accountant: [...PERSONAL, ...SYNC],
  cleaner: PERSONAL,
  security: PERSONAL,
  other: PERSONAL,
}

export function canOpenSettingsSection(role: string | null | undefined, section: SettingsSection): boolean {
  if (!REQUIRE_LOGIN) return true
  // No role yet means no clinic configuration — personal preferences only,
  // which is the same answer as for a non-clinical staff member.
  if (!role || !Object.prototype.hasOwnProperty.call(SETTINGS_ACCESS, role)) return PERSONAL.includes(section)
  return SETTINGS_ACCESS[role as Role].includes(section)
}

export function allowedSettingsSections(role: string | null | undefined): SettingsSection[] {
  if (!REQUIRE_LOGIN) return [...SETTINGS_ACCESS.owner]
  if (!role || !Object.prototype.hasOwnProperty.call(SETTINGS_ACCESS, role)) return [...PERSONAL]
  return [...SETTINGS_ACCESS[role as Role]]
}

/**
 * Only clinic owner or manager can alter recorded prices, discounts,
 * or financial tariff valuations once entered.
 */
export function canEditFinancialPrice(role: string | null | undefined): boolean {
  if (!REQUIRE_LOGIN) return true
  return role === 'owner' || role === 'manager'
}

/**
 * Hard deleting financial or patient records is strictly prohibited across all roles.
 * Only soft-deactivation (archive) is permitted for managers and owners.
 */
export function canHardDeleteRecord(): boolean {
  return false
}

export function canArchiveRecord(role: string | null | undefined): boolean {
  if (!REQUIRE_LOGIN) return true
  return role === 'owner' || role === 'manager'
}

/**
 * Doctors, secretaries/receptionists, assistants, hygienists, managers, and owners
 * may all record a doctor's clinical performance (عملکرد پزشک / درمان).
 */
export function canRecordDoctorPerformance(role: string | null | undefined): boolean {
  if (!REQUIRE_LOGIN) return true
  return (
    role === 'owner' ||
    role === 'manager' ||
    role === 'doctor' ||
    role === 'receptionist' ||
    role === 'assistant' ||
    role === 'hygienist'
  )
}

/**
 * Recording a standalone payment WITHOUT linked doctor performance (e.g. deposit/بیعانه,
 * prepayment before treatment, or overpayment exceeding the recorded performance amount)
 * is strictly restricted to clinic managers and owners.
 */
export function canRecordUnlinkedPayment(role: string | null | undefined): boolean {
  if (!REQUIRE_LOGIN) return true
  return role === 'owner' || role === 'manager'
}

/**
 * Full 100% edit / correction override for sensitive records (amounts, tariffs,
 * duplicate payments, duplicate treatments, or archived records) is strictly
 * restricted to clinic managers and owners. Zero hard delete applies to everyone.
 */
export function canEditAnyFinancialOrDuplicateRecord(role: string | null | undefined): boolean {
  if (!REQUIRE_LOGIN) return true
  return role === 'owner' || role === 'manager'
}
