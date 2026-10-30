import { expect, it } from 'vitest'
import { RvgSensorController } from './rvgTwainDriver'
it('never claims a physical connection or manufactures a radiograph without a device bridge', () => {
  const sensor = new RvgSensorController({
    sensorModel: 'Generic_TWAIN',
    serialNumber: 'plausible-serial',
    resolutionDpi: 600,
  })
  expect(sensor.connect()).toBe(false)
  expect(sensor.getState()).toBe('DISCONNECTED')
  expect(sensor.armSensor()).toBe(false)
  expect(
    sensor.captureShot({
      toothNumber: 11,
      patientId: 'test',
      exposureTimeMs: 120,
      radiationDoseMicroGy: 45,
      contrastPreset: 'bone_detail',
    })
  ).toBeNull()
})
