/** One pass; no repeated array copying for a large individual history. */
export function groupRowsByPatient<T extends { patient_id: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const id = row.patient_id
    const group = groups.get(id)
    if (group) group.push(row)
    else groups.set(id, [row])
  }
  return groups
}
