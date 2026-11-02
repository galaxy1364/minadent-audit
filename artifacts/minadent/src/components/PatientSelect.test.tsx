import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PatientSelect } from './PatientSelect'
it('MD-FIN-DIR-004: bounds options while searching every identity and preserving a selected later row', () => {
  const patients = Array.from({ length: 50000 }, (_, i) => ({
    id: `p-${i}`,
    first_name: 'Synthetic',
    last_name: String(i),
    file_number: `VOL-${i}`,
    is_active: true,
  }))
  render(<PatientSelect patients={patients} value="p-49999" onChange={vi.fn()} />)
  expect(screen.getAllByRole('option').length).toBeLessThanOrEqual(52)
  expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('p-49999')
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'VOL-49998' } })
  expect(screen.getByRole('option', { name: /VOL-49998/ })).toBeTruthy()
})
