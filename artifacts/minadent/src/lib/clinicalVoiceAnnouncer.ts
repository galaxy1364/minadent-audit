/**
 * clinicalVoiceAnnouncer.ts — Persian Voice & AI Clinical Audio Alert Engine
 *
 * Provides real-time Persian voice announcements for dental operatories and clinical alerts:
 * 1. Medical Safety Hard-Stops & Allergy Audio Warnings (AHA, ADA, AAOMS).
 * 2. Operatory Patient Queue Calling («بیمار محترم ...، لطفاً به یونیت شماره ... مراجعه فرمایید»).
 * 3. Pure native browser Web Speech API (fa-IR) + Web Audio API synthesizer fallback (zero external mp3 downloads).
 * 4. Settings persistence (Mute, Volume, Speech Rate, Sound Effects).
 */

import { chimes } from './chimes.ts'

export interface VoiceAnnouncerSettings {
  enabled: boolean
  volume: number // 0.0 to 1.0
  rate: number // 0.5 to 2.0 (default 1.0)
  pitch: number // 0.5 to 2.0 (default 1.0)
  playChimeBeforeSpeech: boolean
}

export const VOICE_SETTINGS_KEY = 'minadent-voice-settings'

const DEFAULT_SETTINGS: VoiceAnnouncerSettings = {
  enabled: true,
  volume: 1.0,
  rate: 1.0,
  pitch: 1.0,
  playChimeBeforeSpeech: true,
}

export function getVoiceSettings(): VoiceAnnouncerSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS
  try {
    const saved = localStorage.getItem(VOICE_SETTINGS_KEY)
    if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
  } catch {
    // fallback
  }
  return DEFAULT_SETTINGS
}

export function setVoiceSettings(settings: Partial<VoiceAnnouncerSettings>): VoiceAnnouncerSettings {
  const current = getVoiceSettings()
  const updated = { ...current, ...settings }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(updated))
  }
  return updated
}

class ClinicalVoiceAnnouncer {
  private lastSpokenPhrase: string = ''
  private lastSpokenTime: number = 0

  /**
   * Speaks a Persian sentence using the browser SpeechSynthesis API.
   */
  speak(
    text: string,
    options?: { priority?: 'high' | 'normal'; alertSound?: 'alarm' | 'warning' | 'success' }
  ): boolean {
    const settings = getVoiceSettings()
    if (!settings.enabled || !text.trim()) return false

    // Debounce duplicate utterances within 4 seconds
    const now = Date.now()
    if (this.lastSpokenPhrase === text && now - this.lastSpokenTime < 4000) {
      return false
    }
    this.lastSpokenPhrase = text
    this.lastSpokenTime = now

    // Play acoustic medical chime first if enabled
    if (settings.playChimeBeforeSpeech) {
      if (options?.alertSound === 'alarm') {
        chimes.playAlarm()
      } else if (options?.alertSound === 'warning') {
        chimes.playWarning()
      } else if (options?.alertSound === 'success') {
        chimes.playSuccess()
      }
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false
    }

    try {
      const synth = window.speechSynthesis
      // Cancel previous non-urgent utterances
      if (options?.priority === 'high') {
        synth.cancel()
      }

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'fa-IR'
      utterance.volume = settings.volume
      utterance.rate = settings.rate
      utterance.pitch = settings.pitch

      // Try selecting a Persian voice if available
      const voices = synth.getVoices()
      const persianVoice = voices.find(
        (v) =>
          v.lang.startsWith('fa') || v.name.toLowerCase().includes('persian') || v.name.toLowerCase().includes('farsi')
      )
      if (persianVoice) {
        utterance.voice = persianVoice
      }

      synth.speak(utterance)
      return true
    } catch {
      return false
    }
  }

  /**
   * Announces a clinical contraindication or allergy alert
   * e.g. «هشدار بالینی: بیمار به پنی‌سیلین حساسیت دارد»
   */
  announceClinicalAlert(title: string, description?: string): void {
    const sentence = `هشدار بالینی. ${title}. ${description ? description.slice(0, 100) : ''}`
    this.speak(sentence, { priority: 'high', alertSound: 'alarm' })
  }

  /**
   * Calls a patient to an operatory unit over clinic speakers
   * e.g. «بیمار محترم علیرضا حسینی، لطفاً به یونیت شماره ۲ مراجعه فرمایید.»
   */
  callPatientToUnit(patientName: string, unitNameOrNumber: string | number): void {
    const persianUnit = String(unitNameOrNumber).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)])
    const text = `بیمار محترم ${patientName}، لطفاً به یونیت شماره ${persianUnit} مراجعه فرمایید.`
    this.speak(text, { priority: 'normal', alertSound: 'success' })
  }

  /**
   * Announces an emergency hard-stop before procedure execution
   */
  announceHardStop(reason: string): void {
    const text = `توقف درمان! ${reason}`
    this.speak(text, { priority: 'high', alertSound: 'alarm' })
  }
}

export const voiceAnnouncer = new ClinicalVoiceAnnouncer()
