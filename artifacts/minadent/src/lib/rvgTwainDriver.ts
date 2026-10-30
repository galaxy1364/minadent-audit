/**
 * rvgTwainDriver.ts — Dental Intraoral Digital Radiography (RVG) & TWAIN Sensor Driver
 *
 * Declares the integration contract for dental digital sensors; no native bridge is installed.
 * Hardware operations remain unavailable until a verified device adapter is provided.
 * Intended adapter responsibilities:
 * 1. Sensor device discovery & handshake status (DISCONNECTED, READY, ARMED, CAPTURED).
 * 2. Arming sensor for X-ray exposure trigger.
 * 3. Digital image enhancement (gamma contrast, sharpening filter, noise suppression).
 * 4. Automatic tooth attachment & radiographic radiation dose record (DICOM-compliant metadata).
 */

export type RvgSensorModel = 'Vatech_EzSensor_HD' | 'Carestream_CS5200' | 'Durr_VistaRay_7' | 'Generic_TWAIN'

export type SensorState = 'DISCONNECTED' | 'READY' | 'ARMED_FOR_EXPOSURE' | 'ACQUIRING' | 'ACQUIRED_READY'

export interface RvgDeviceConfig {
  sensorModel: RvgSensorModel
  serialNumber: string
  resolutionDpi: number // e.g. 600 DPI for high-res intraoral
  usbPort?: string
}

export interface RadiographyShotMetadata {
  toothNumber: number
  patientId: string
  exposureTimeMs: number
  radiationDoseMicroGy: number
  contrastPreset: 'bone_detail' | 'periapical_apex' | 'caries_detection' | 'soft_tissue'
}

export interface CapturedRvgImage {
  imageId: string
  sensorModel: RvgSensorModel
  toothNumber: number
  patientId: string
  resolution: { width: number; height: number; dpi: number }
  exposureTimeMs: number
  radiationDoseMicroGy: number
  capturedAt: string
  filterApplied: string
  dataUrl: string
}

/** A native manufacturer bridge is required; the web app has none configured. */
export class RvgSensorController {
  constructor(_config: RvgDeviceConfig) {}
  connect(): boolean {
    return false
  }
  getState(): SensorState {
    return 'DISCONNECTED'
  }
  armSensor(): boolean {
    return false
  }
  captureShot(_meta: RadiographyShotMetadata): CapturedRvgImage | null {
    return null
  }
  resetToReady(): void {
    /* No hardware connection to reset. */
  }
}
