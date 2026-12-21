import React, { useState } from 'react'
import { Calendar, Users, FileCheck2, Anchor, ChevronLeft } from 'lucide-react'

export const V2_ONBOARDING_STORAGE_KEY = 'minadent_v2_onboarded_v1'

const SLIDES = [
  {
    id: 'booking',
    title: 'نوبت‌دهی ساده با پیش‌نمایش',
    description:
      'ابتدا اطلاعات نوبت را وارد کنید، در مرحله بعد پیش‌نمایش آن را ببینید و با یک لمس کد پیگیری دریافت کنید.',
    icon: <Calendar size={38} className="text-teal-700" />,
    bg: 'bg-teal-50',
  },
  {
    id: 'patients',
    title: 'پرونده و تاریخچه کامل بیمار',
    description:
      'شماره دندان با علامت L پالمر، نام پزشک، تاریخ دقیق، مبلغ کارکرد و بدهکار یا بستانکار بودن بیمار همه‌جا ثابت و شفاف است.',
    icon: <Users size={38} className="text-sky-700" />,
    bg: 'bg-sky-50',
  },
  {
    id: 'finance',
    title: 'چک صیادی، خرج چک و اقساط',
    description:
      'چک ۱۶ رقمی صیادی را ثبت کنید، آن را به غیر خرج کنید (با نام و توضیحات گیرنده) و اقساط بیمار را با یک لمس تسویه نمایید.',
    icon: <FileCheck2 size={38} className="text-violet-700" />,
    bg: 'bg-violet-50',
  },
  {
    id: 'implant',
    title: 'ایمپلنت و یادآوری خودکار',
    description:
      'کشیدن هم‌زمان، پودر استخوان، سینوس لیفت، ممبرین و ریج اسپلیت را تیک بزنید تا یادآوری پیگیری ۵ ماهه خودکار ثبت شود.',
    icon: <Anchor size={38} className="text-emerald-700" />,
    bg: 'bg-emerald-50',
  },
]

export function V2Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const slide = SLIDES[step]
  const isLast = step === SLIDES.length - 1

  const finish = () => {
    try {
      localStorage.setItem(V2_ONBOARDING_STORAGE_KEY, '1')
    } catch {
      // ignore storage errors in restricted environments
    }
    onDone()
  }

  return (
    <div
      dir="rtl"
      data-testid="v2-onboarding"
      className="fixed inset-0 z-50 bg-[#F4F7F6] flex flex-col justify-between p-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <span className="text-sm font-extrabold text-teal-900">مینادنت</span>
        <button
          type="button"
          onClick={finish}
          className="min-h-[44px] px-3 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          رد کردن
        </button>
      </div>

      <div className="max-w-md w-full mx-auto flex flex-col items-center text-center gap-6 py-8">
        <div className={`w-24 h-24 rounded-3xl ${slide.bg} flex items-center justify-center`}>
          {slide.icon}
        </div>
        <div className="space-y-2.5">
          <h2 className="text-xl font-black text-slate-900 leading-snug">{slide.title}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{slide.description}</p>
        </div>

        <div className="flex items-center gap-2 pt-2" aria-label="پیشرفت راهنما">
          {SLIDES.map((s, idx) => (
            <span
              key={s.id}
              className={`h-2 rounded-full transition-all ${
                idx === step ? 'w-7 bg-teal-700' : 'w-2 bg-slate-300'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => (isLast ? finish() : setStep((v) => v + 1))}
          className="w-full min-h-[50px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation"
        >
          <span>{isLast ? 'شروع کار با برنامه' : 'بعدی'}</span>
          {!isLast && <ChevronLeft size={18} />}
        </button>
      </div>
    </div>
  )
}
