// PatientAlerts.tsx — the red cards that interrupt whoever opens a file.
//
// All the decisions about WHAT to show live in lib/patientAlerts.ts so
// they can be tested. This file only decides how it looks.
import React, { useState, useEffect, useMemo } from 'react'
import { X, AlertTriangle, HeartPulse, Pill, Wallet, Volume2 } from 'lucide-react'
import { buildPatientAlerts } from '../lib/patientAlerts'
import type { PatientAlert, PatientAlertKind, AlertPatientFields, AlertBalance } from '../lib/patientAlerts'
import { toPersianDigits } from '../lib/persianDate'
import { chimes } from '../lib/chimes'
import { h } from '../lib/haptics'
import { voiceAnnouncer } from '../lib/clinicalVoiceAnnouncer'

const ICONS: Record<PatientAlertKind, React.ReactNode> = {
  allergy: <AlertTriangle size={16} />,
  condition: <HeartPulse size={16} />,
  medication: <Pill size={16} />,
  debt: <Wallet size={16} />,
}

/** Clinical alerts are red; the money one is amber. A dentist scanning
 * the corner should be able to tell "this could hurt the patient" from
 * "this costs the clinic" without reading either. */
const STYLES: Record<PatientAlertKind, string> = {
  allergy: 'bg-error-600 text-white border-error-700',
  condition: 'bg-error-500 text-white border-error-600',
  medication: 'bg-error-500 text-white border-error-600',
  debt: 'bg-amber-500 text-white border-amber-600',
}

interface Props {
  patient: AlertPatientFields | null
  balance: AlertBalance | null
  hideDebt?: boolean
}

export function PatientAlerts({ patient, balance, hideDebt = false }: Props) {
  const alerts = useMemo(() => (patient ? buildPatientAlerts(patient, balance) : []), [patient, balance])

  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  // Dismissal is per patient and per visit to the file, never persisted.
  // An allergy that was acknowledged last month must interrupt again the
  // next time the file is opened — that is the entire point of the card.
  useEffect(() => {
    setDismissed(new Set())
  }, [patient?.id])

  const visible = alerts.filter((a) => (!hideDebt || a.kind !== 'debt') && !dismissed.has(a.id))
  const highRisk = visible.some((a) => a.kind === 'allergy' || a.kind === 'condition')

  // Alert dentist with clinical chime when high-risk medical alerts appear
  useEffect(() => {
    if (highRisk) {
      chimes.playWarning()
      h.warning()
    }
  }, [patient?.id, highRisk])

  if (visible.length === 0) return null

  return (
    <div
      className="w-full flex flex-col gap-1.5 mb-1.5 animate-fade-in"
      role="alert"
      aria-live="polite"
    >
      {visible.map((alert) => (
        <AlertCard
          key={alert.id}
          alert={alert}
          onDismiss={() => {
            chimes.playPop()
            h.tap()
            setDismissed((prev) => new Set(prev).add(alert.id))
          }}
        />
      ))}
    </div>
  )
}

function AlertCard({ alert, onDismiss }: { alert: PatientAlert; onDismiss: () => void }) {
  const handlePlayVoice = () => {
    h.tap()
    voiceAnnouncer.announceClinicalAlert(alert.title, alert.items.join('، '))
  }

  return (
    <div className={`rounded-xl border shadow-sm px-2.5 py-1 flex items-center gap-2 ${STYLES[alert.kind]}`}>
      <span className="shrink-0">{ICONS[alert.kind]}</span>
      <p className="text-xs leading-5 truncate min-w-0 flex-1">
        <span className="font-black ml-1">{alert.title}:</span>
        {/* Persian digits so a balance reads the way the rest of the app writes numbers. */}
        <span>{toPersianDigits(alert.items.join(' — '))}</span>
      </p>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={handlePlayVoice}
          title="پخش صوتی هشدار پزشکی"
          aria-label={`پخش صوتی هشدار ${alert.title}`}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/25 active:bg-white/35 transition-all-smooth press-scale touch-manipulation"
        >
          <Volume2 size={15} />
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={`بستن هشدار ${alert.title}`}
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/20 transition-all-smooth press-scale touch-manipulation"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  )
}
