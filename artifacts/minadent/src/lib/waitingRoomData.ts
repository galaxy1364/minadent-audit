import { db } from './db'
import { CLINIC_ID, getActivePrincipal } from './tenantSession'
import { canAccess } from './permissions'
import { maskPatientNameForPublicDisplay } from './operatoryWorkflow'
import type { Appointment, Doctor, Unit } from '../types'

export type WaitingRoomAppointment = Pick<
  Appointment,
  'id' | 'date' | 'status' | 'doctor_id' | 'unit_id' | 'start_time' | 'check_in_time' | 'chair_entry_time'
> & {
  patient: { first_name: string; last_name: string } | null
}

/** A display-only projection. Never return a patient's full clinical or finance object. */
export async function fetchWaitingRoomData(date: string): Promise<{
  appointments: WaitingRoomAppointment[]
  doctors: Array<Pick<Doctor, 'id' | 'name' | 'specialty'>>
  units: Unit[]
}> {
  const principal = getActivePrincipal()
  if (!principal || !CLINIC_ID || !canAccess(principal.role, '/appointments'))
    throw new Error('دسترسی نمایشگر انتظار مجاز نیست')
  const [all, doctors, units] = await Promise.all([
    db.appointments.where('clinic_id').equals(CLINIC_ID).toArray(),
    db.doctors.where('clinic_id').equals(CLINIC_ID).toArray(),
    db.units.where('clinic_id').equals(CLINIC_ID).toArray(),
  ])
  const appointments = await Promise.all(
    all
      .filter((a) => a.date === date && (a.status === 'arrived' || a.status === 'in_chair'))
      .map(async (a) => {
        const patient = await db.patients.get(a.patient_id)
        const alias =
          patient?.clinic_id === CLINIC_ID
            ? maskPatientNameForPublicDisplay(`${patient.first_name} ${patient.last_name}`)
            : ''
        return {
          id: a.id,
          date: a.date,
          status: a.status,
          doctor_id: a.doctor_id,
          unit_id: a.unit_id,
          start_time: a.start_time,
          check_in_time: a.check_in_time,
          chair_entry_time: a.chair_entry_time,
          patient: alias ? { first_name: alias, last_name: '' } : null,
        }
      })
  )
  return { appointments, doctors: doctors.map((d) => ({ id: d.id, name: d.name, specialty: d.specialty })), units }
}
