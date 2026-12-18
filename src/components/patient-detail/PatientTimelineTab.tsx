import React from 'react'
import { Clock } from 'lucide-react'
import type { PatientTimeline } from '../../types'
import { Card, EmptyState } from '../ui'
import { toJalaliStringPretty } from '../../lib/persianDate'

export interface PatientTimelineTabProps {
  timeline: PatientTimeline[]
  timelineIcons: Record<string, React.ReactNode>
}

export function PatientTimelineTab({ timeline, timelineIcons }: PatientTimelineTabProps) {
  if (timeline.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState icon={<Clock size={56} />} title="رویدادی ثبت نشده" description="تایم‌لاین این بیمار خالی است" />
      </Card>
    )
  }

  return (
    <Card className="p-4 md:p-6">
      <div className="relative">
        <div className="absolute right-5 top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700" />
        <div className="space-y-4">
          {timeline.map((event) => (
            <div key={event.id} className="relative flex items-start gap-3 pr-2" data-testid="patient-timeline-event">
              <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-950/50 text-primary-600 dark:text-primary-300 flex items-center justify-center flex-shrink-0 z-10">
                {timelineIcons[event.event_type] || timelineIcons.default}
              </div>
              <div className="flex-1 min-w-0 pb-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-sm font-medium text-slate-800 dark:text-slate-100">{event.title || 'رویداد'}</h4>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{toJalaliStringPretty(event.event_date)}</span>
                </div>
                {event.description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{event.description}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
