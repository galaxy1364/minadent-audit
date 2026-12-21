import type { DashboardRole } from './V2DashboardView'
import React, { useMemo, useState } from 'react'
import { LogIn, LogOut, ShieldCheck, UserCheck, UserPlus, UserX } from 'lucide-react'
import { h } from '../../lib/haptics'
import { V2SegmentedTabs, V2Sheet } from './V2Primitives'

export const V2_ACCOUNTS_KEY = 'minadent_v2_accounts_v1'
export const V2_SESSION_KEY = 'minadent_v2_active_session_v1'

export interface V2StaffAccount {
  id: string
  name: string
  email: string
  passwordHash: string
  role: DashboardRole
  active: boolean
  createdAt: string
}

export interface V2ActiveSession {
  accountId: string
  name: string
  email: string
  role: DashboardRole
  signedInAt: string
}

const ROLE_META: Record<DashboardRole, { label: string; badgeCls: string; barCls: string }> = {
  manager: {
    label: 'مدیر',
    badgeCls: 'bg-violet-600 text-white',
    barCls: 'border-r-[5px] border-r-violet-500',
  },
  doctor: {
    label: 'پزشک',
    badgeCls: 'bg-sky-600 text-white',
    barCls: 'border-r-[5px] border-r-sky-500',
  },
  secretary: {
    label: 'منشی',
    badgeCls: 'bg-emerald-600 text-white',
    barCls: 'border-r-[5px] border-r-emerald-500',
  },
}

export async function hashPassword(plain: string): Promise<string> {
  const normalized = plain.trim()
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(`minadent-v2::${normalized}`)
    const digest = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback for environments without subtle crypto
  let hash = 5381
  const s = `minadent-v2::${normalized}`
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) + hash) ^ s.charCodeAt(i)
  }
  return `fb_${(hash >>> 0).toString(16)}`
}

export function loadV2Accounts(): V2StaffAccount[] {
  try {
    const raw = window.localStorage.getItem(V2_ACCOUNTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveV2Accounts(accounts: V2StaffAccount[]): void {
  try {
    window.localStorage.setItem(V2_ACCOUNTS_KEY, JSON.stringify(accounts))
  } catch {
    // ignore storage errors
  }
}

export function loadV2Session(): V2ActiveSession | null {
  try {
    const raw = window.localStorage.getItem(V2_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as V2ActiveSession
    if (!parsed || !parsed.accountId || !parsed.role) return null
    return parsed
  } catch {
    return null
  }
}

export function saveV2Session(session: V2ActiveSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(V2_SESSION_KEY)
    } else {
      window.localStorage.setItem(V2_SESSION_KEY, JSON.stringify(session))
    }
  } catch {
    // ignore storage errors
  }
}

export function V2AuthSheet({
  open,
  onClose,
  session,
  onSessionChange,
}: {
  open: boolean
  onClose: () => void
  session: V2ActiveSession | null
  onSessionChange: (next: V2ActiveSession | null) => void
}) {
  const [accounts, setAccounts] = useState<V2StaffAccount[]>(() =>
    typeof window !== 'undefined' ? loadV2Accounts() : [],
  )
  const [tab, setTab] = useState<'login' | 'manage'>('login')

  // Login form
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Add user / first manager setup form
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<DashboardRole>('secretary')
  const [manageMsg, setManageMsg] = useState<string | null>(null)
  const [manageErr, setManageErr] = useState<string | null>(null)

  const isFirstSetup = accounts.length === 0
  const isManager = session?.role === 'manager'

  const activeCount = useMemo(() => accounts.filter((a) => a.active).length, [accounts])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)
    const em = loginEmail.trim().toLowerCase()
    if (!em || !loginPassword.trim()) {
      setLoginError('جیمیل و رمز عبور الزامی است.')
      h.error()
      return
    }
    setBusy(true)
    try {
      const target = accounts.find((a) => a.email.toLowerCase() === em)
      if (!target) {
        setLoginError('حسابی با این جیمیل یافت نشد.')
        h.error()
        return
      }
      if (!target.active) {
        setLoginError('این حساب توسط مدیر غیرفعال شده است.')
        h.error()
        return
      }
      const hashed = await hashPassword(loginPassword)
      if (hashed !== target.passwordHash) {
        setLoginError('رمز عبور اشتباه است.')
        h.error()
        return
      }
      const nextSession: V2ActiveSession = {
        accountId: target.id,
        name: target.name,
        email: target.email,
        role: target.role,
        signedInAt: new Date().toISOString(),
      }
      saveV2Session(nextSession)
      onSessionChange(nextSession)
      setLoginPassword('')
      h.success()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setManageErr(null)
    setManageMsg(null)
    const name = newName.trim()
    const email = newEmail.trim().toLowerCase()
    const pwd = newPassword.trim()
    if (!name || !email || !email.includes('@')) {
      setManageErr('نام و جیمیل معتبر الزامی است.')
      h.error()
      return
    }
    if (pwd.length < 6) {
      setManageErr('رمز عبور حداقل ۶ کاراکتر باشد.')
      h.error()
      return
    }
    if (accounts.some((a) => a.email.toLowerCase() === email)) {
      setManageErr('این جیمیل قبلاً ثبت شده است.')
      h.error()
      return
    }
    setBusy(true)
    try {
      const roleToAssign: DashboardRole = isFirstSetup ? 'manager' : newRole
      const passwordHash = await hashPassword(pwd)
      const created: V2StaffAccount = {
        id: `acc-${Date.now()}`,
        name,
        email,
        passwordHash,
        role: roleToAssign,
        active: true,
        createdAt: new Date().toISOString(),
      }
      const updated = [created, ...accounts]
      saveV2Accounts(updated)
      setAccounts(updated)
      setNewName('')
      setNewEmail('')
      setNewPassword('')
      setManageMsg(`حساب «${name}» با نقش ${ROLE_META[roleToAssign].label} ثبت شد.`)
      h.success()

      if (isFirstSetup) {
        const nextSession: V2ActiveSession = {
          accountId: created.id,
          name: created.name,
          email: created.email,
          role: created.role,
          signedInAt: new Date().toISOString(),
        }
        saveV2Session(nextSession)
        onSessionChange(nextSession)
        onClose()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleToggleActive = (accId: string) => {
    if (session?.accountId === accId) return
    const updated = accounts.map((a) =>
      a.id === accId ? { ...a, active: !a.active } : a,
    )
    saveV2Accounts(updated)
    setAccounts(updated)
    h.toggle()
  }

  const handleLogout = () => {
    saveV2Session(null)
    onSessionChange(null)
    setTab('login')
    h.cancel()
  }

  return (
    <V2Sheet
      open={open}
      onClose={onClose}
      title={isFirstSetup ? 'راه‌اندازی اولین حساب مدیر' : 'حساب کاربری و دسترسی‌ها'}
    >
      <div className="space-y-4" data-testid="v2-auth-sheet">
        {session && (
          <div
            className={`bg-slate-50 border border-slate-200 ${ROLE_META[session.role].barCls} rounded-2xl p-3 flex items-center justify-between gap-2`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-900 truncate">{session.name}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-black ${ROLE_META[session.role].badgeCls}`}>
                  {ROLE_META[session.role].label}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500 truncate mt-0.5" dir="ltr">
                {session.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <LogOut size={14} />
              <span>خروج</span>
            </button>
          </div>
        )}

        {!isFirstSetup && isManager && (
          <V2SegmentedTabs<'login' | 'manage'>
            ariaLabel="بخش‌های حساب کاربری"
            value={tab}
            onChange={(next) => {
              h.select()
              setTab(next)
            }}
            options={[
              { id: 'login', label: 'تغییر حساب / ورود' },
              { id: 'manage', label: 'مدیریت کاربران', count: activeCount },
            ]}
          />
        )}

        {isFirstSetup ? (
          <form onSubmit={handleCreateAccount} className="space-y-3">
            <div className="flex items-center gap-2 text-violet-800 bg-violet-50 border border-violet-200 rounded-xl p-3 text-xs font-bold">
              <ShieldCheck size={18} className="shrink-0" />
              <span>نام، جیمیل و رمز مدیر را بسازید تا بتوانید پزشک و منشی اضافه کنید.</span>
            </div>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="نام مدیر"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900"
            />
            <input
              type="email"
              dir="ltr"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="manager@gmail.com"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900"
            />
            <input
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="رمز عبور (حداقل ۶ کاراکتر)"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900"
            />
            {manageErr && <p className="text-xs font-extrabold text-rose-600">{manageErr}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
            >
              <UserPlus size={18} />
              <span>ثبت اولین حساب مدیر</span>
            </button>
          </form>
        ) : tab === 'manage' && isManager ? (
          <div className="space-y-4">
            <form onSubmit={handleCreateAccount} className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3">
              <p className="text-xs font-black text-slate-800">افزودن پرسنل جدید</p>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="نام پزشک یا منشی"
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-base font-bold text-slate-900"
              />
              <input
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@gmail.com"
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-base font-bold text-slate-900"
              />
              <input
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-base font-bold text-slate-900"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {(['doctor', 'secretary', 'manager'] as DashboardRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      h.select()
                      setNewRole(r)
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-black border cursor-pointer touch-manipulation ${
                      newRole === r
                        ? ROLE_META[r].badgeCls + ' border-transparent'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {ROLE_META[r].label}
                  </button>
                ))}
              </div>
              {manageErr && <p className="text-xs font-extrabold text-rose-600">{manageErr}</p>}
              {manageMsg && <p className="text-xs font-extrabold text-emerald-700">{manageMsg}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
              >
                <UserPlus size={16} />
                <span>ثبت کاربر</span>
              </button>
            </form>

            <div className="space-y-2">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`bg-white border border-slate-200 ${ROLE_META[acc.role].barCls} rounded-2xl p-3 flex items-center justify-between gap-2`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-black truncate ${acc.active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                        {acc.name}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-black ${ROLE_META[acc.role].badgeCls}`}>
                        {ROLE_META[acc.role].label}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-500 truncate mt-0.5" dir="ltr">
                      {acc.email}
                    </p>
                  </div>
                  {session?.accountId !== acc.id && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(acc.id)}
                      className={`min-h-[38px] px-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer touch-manipulation ${
                        acc.active
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {acc.active ? <UserX size={14} /> : <UserCheck size={14} />}
                      <span>{acc.active ? 'غیرفعال' : 'فعال'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="email"
              dir="ltr"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="your-email@gmail.com"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900"
            />
            <input
              type="password"
              dir="ltr"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="رمز عبور"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900"
            />
            {loginError && <p className="text-xs font-extrabold text-rose-600">{loginError}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
            >
              <LogIn size={18} />
              <span>ورود به حساب</span>
            </button>
          </form>
        )}
      </div>
    </V2Sheet>
  )
}
