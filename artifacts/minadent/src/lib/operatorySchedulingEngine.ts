/**
 * operatorySchedulingEngine.ts — Dynamic Operatory Scheduling & Infection Control Buffer Engine
 *
 * Implements clinical workflow & operatory turnaround standards (CDC, ADA, Ergonomics):
 * 1. Procedure-Specific Duration Estimation based on CDT/treatment complexity.
 * 2. Mandatory Operatory Turnaround & Disinfection Buffer (۱۰-۱۵ دقیقه ضدعفونی سطوح یونیت بین بیماران).
 * 3. Multi-Chair Collision Prevention (جلوگیری از تخصیص همزمان یک پزشک به دو یونیت مجزا).
 * 4. Capacity & Chair Utilization Optimization.
 */

export const PROCEDURE_DURATIONS_MINUTES: Record<string, number> = {
  EXAMINATION: 15,
  SCALING_PROPHYLAXIS: 30,
  COMPOSITE_RESTORATION: 40,
  ROOT_CANAL_ANTERIOR: 45,
  ROOT_CANAL_MOLAR: 60,
  SURGICAL_EXTRACTION: 45,
  IMPLANT_PLACEMENT_SINGLE: 60,
  IMPLANT_PLACEMENT_MULTIPLE: 90,
  SINUS_LIFT_SURGERY: 90,
  ORTHODONTIC_ADJUSTMENT: 20,
  BLEACHING_OFFICE: 45,
}

export const MANDATORY_DISINFECTION_BUFFER_MINUTES = 10

export interface AppointmentSlotRequest {
  procedureKey: string
  doctorId: string
  chairId: string // e.g. "unit-1", "unit-2"
  desiredStartTimeStr: string // "HH:MM" e.g. "16:00"
}

export interface CalculatedAppointmentSlot {
  procedureDurationMinutes: number
  disinfectionBufferMinutes: number
  totalOccupancyMinutes: number
  startTimeStr: string
  procedureEndTimeStr: string
  chairReadyForNextPatientTimeStr: string
}

function timeStrToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number)
  return h * 60 + m
}

function minutesToTimeStr(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * Calculates accurate appointment duration and infection control chair turnaround time.
 */
export function calculateOperatoryAppointmentSlot(
  request: AppointmentSlotRequest
): CalculatedAppointmentSlot {
  const duration = PROCEDURE_DURATIONS_MINUTES[request.procedureKey] || 30
  const buffer = MANDATORY_DISINFECTION_BUFFER_MINUTES
  const totalOccupancy = duration + buffer

  const startMins = timeStrToMinutes(request.desiredStartTimeStr)
  const procEndMins = startMins + duration
  const readyMins = startMins + totalOccupancy

  return {
    procedureDurationMinutes: duration,
    disinfectionBufferMinutes: buffer,
    totalOccupancyMinutes: totalOccupancy,
    startTimeStr: request.desiredStartTimeStr,
    procedureEndTimeStr: minutesToTimeStr(procEndMins),
    chairReadyForNextPatientTimeStr: minutesToTimeStr(readyMins),
  }
}

/**
 * Detects whether two appointments collide on the same chair or with the same doctor.
 */
export function detectOperatoryCollision(
  slotA: { doctorId: string; chairId: string; startMin: number; endMin: number },
  slotB: { doctorId: string; chairId: string; startMin: number; endMin: number }
): { hasCollision: boolean; reasonFa?: string } {
  // Overlap condition: startA < endB && startB < endA
  const overlaps = slotA.startMin < slotB.endMin && slotB.startMin < slotA.endMin
  if (!overlaps) {
    return { hasCollision: false }
  }

  if (slotA.chairId === slotB.chairId) {
    return {
      hasCollision: true,
      reasonFa: `تداخل یونیت دندانپزشکی: یونیت شماره ${slotA.chairId} در این بازه زمانی اشغال است.`,
    }
  }

  if (slotA.doctorId === slotB.doctorId) {
    return {
      hasCollision: true,
      reasonFa: `تداخل زمان پزشک: پزشک انتخابی در این بازه زمانی بر روی یونیت دیگری مشغول جراحی/درمان است.`,
    }
  }

  return { hasCollision: false }
}
