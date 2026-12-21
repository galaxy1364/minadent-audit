import React, { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { clinicLocalDate } from '../../lib/clinicDate'
import {
  getHoliday,
  getJalaliMonthGrid,
  getJalaliMonthYear,
  jalaliToGregorian,
  persianMonths,
  persianWeekdaysShort,
  toJalaliStringPretty,
  toPersianDigits,
} from '../../lib/persianDate'
import type { AppointmentWithRelations, Patient } from '../../types'
import { V2Card, V2EmptyState, V2PageHeader } from './V2Primitives'

export function V2JalaliCalendarView({
  appointments,
  patients,
  onBack,
  onOpenPatient,
}: {
  appointments: AppointmentWithRelations[]
  patients: Patient[]
  onBack: () => void
  onOpenPatient: (patient: Patient) => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const initialMY = useMemo(() => getJalaliMonthYear(todayIso), [todayIso])
  const [year, setYear] = useState(initialMY.year)
  const [month, setMonth] = useState(initialMY.month)
  const [selectedIso, setSelectedIso] = useState(todayIso)

  const grid = useMemo(() => getJalaliMonthGrid(year, month), [year, month])

  const apptsByDate = useMemo(() => {
    const map = new Map<string, AppointmentWithRelations[]>()
    for (const a of appointments) {
      const d = ((a as { appointment_date?: string }).appointment_date || a.date || '').slice(0, 10)
      if (!d) continue
      const list = map.get(d) || []
      list.push(a)
      map.set(d, list)
    }
    return map
  }, [appointments])

  const selectedAppts = useMemo(
    () => (apptsByDate.get(selectedIso) || []).sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    [apptsByDate, selectedIso],
  )

  const selectedHoliday = useMemo(() => {
    const d = getJalaliMonthYear(selectedIso)
    const gridDay = selectedIso ? toJalaliStringPretty(selectedIso) : ''
    const parts = gridDay.split(' ')
    const dayNum = Number(String(parts[0] || '').replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))))
    if (!dayNum) return null
    return getHoliday(`${d.year}/${String(d.month).padStart(2, '0')}/${String(dayNum).padStart(2, '0')}`)
  }, [selectedIso])

  const prevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1)
      setMonth(12)
    } else {
      setMonth((m) => m - 1)
    }
  }

  const nextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1)
      setMonth(1)
    } else {
      setMonth((m) => m + 1)
    }
  }

  return (
    <div data-testid="v2-jalali-calendar-view">
      <V2PageHeader
        title="تقویم ایرانی"
        subtitle={`${persianMonths[month - 1]} ${toPersianDigits(year)}`}
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setYear(initialMY.year)
              setMonth(initialMY.month)
              setSelectedIso(todayIso)
            }}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-teal-800 cursor-pointer"
          >
            امروز
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <V2Card className="space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="ماه قبل"
              onClick={prevMonth}
              className="w-11 h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
            <p className="text-base font-extrabold text-slate-900">
              {persianMonths[month - 1]} {toPersianDigits(year)}
            </p>
            <button
              type="button"
              aria-label="ماه بعد"
              onClick={nextMonth}
              className="w-11 h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-500">
            {persianWeekdaysShort.map((d, idx) => (
              <div key={d} className={idx === 6 ? 'text-rose-600' : ''}>
                {d}
              </div>
            ))}
          </div>

          <div className="space-y-1">
            {grid.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 gap-1">
                {week.map((day, dIdx) => {
                  if (!day) return <div key={dIdx} className="h-11" />
                  const iso = jalaliToGregorian(year, month, day)
                  const jStr = `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`
                  const isFriday = dIdx === 6
                  const holiday = getHoliday(jStr)
                  const isToday = iso === todayIso
                  const isSelected = iso === selectedIso
                  const count = apptsByDate.get(iso)?.length || 0
                  return (
                    <button
                      key={dIdx}
                      type="button"
                      onClick={() => setSelectedIso(iso)}
                      className={`h-11 rounded-xl flex flex-col items-center justify-center relative text-sm font-bold tabular-nums transition-colors cursor-pointer touch-manipulation ${
                        isSelected
                          ? 'bg-teal-800 text-white'
                          : isToday
                            ? 'bg-teal-50 text-teal-900 border border-teal-300'
                            : isFriday || holiday
                              ? 'text-rose-600 hover:bg-rose-50'
                              : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span>{toPersianDigits(day)}</span>
                      {count > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                            isSelected ? 'bg-teal-200' : 'bg-teal-600'
                          }`}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </V2Card>

        <V2Card padding="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              {toJalaliStringPretty(selectedIso)}
            </h2>
            {selectedHoliday && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700">
                {selectedHoliday}
              </span>
            )}
          </div>
          {selectedAppts.length === 0 ? (
            <V2EmptyState icon={<Calendar size={22} />} title="نوبتی برای این روز ثبت نشده" />
          ) : (
            <div className="divide-y divide-slate-100">
              {selectedAppts.map((a) => {
                const pt = patients.find((p) => p.id === a.patient_id)
                const name = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!pt}
                    onClick={() => pt && onOpenPatient(pt)}
                    className="w-full px-4 py-3 min-h-[60px] flex items-center justify-between gap-3 hover:bg-slate-50 text-right cursor-pointer disabled:cursor-default"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{a.type || 'ویزیت'}</p>
                    </div>
                    <span className="shrink-0 text-xs font-black text-teal-800 tabular-nums">
                      {toPersianDigits((a.start_time || '').slice(0, 5) || '--:--')}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>
    </div>
  )
}
