import { describe, it, expect } from 'vitest'
import {
  computeSha256Digest,
  sealDocumentSignature,
  verifyDocumentSignature,
  CryptographicSignatureEnvelope,
} from './signatureSecurity'

describe('Cryptographic Digital Signature & Tamper Evidence (HIPAA / Iran E-Commerce Art 10)', () => {
  const dummySignatureUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAA'
  const validConsentText = 'من به عنوان بیمار، کلیه مخاطرات جراحی ایمپلنت و بی حسی را متوجه شده و رضایت کامل دارم.'
  const patientNationalId = '0012345678'

  it('computes deterministic and non-empty SHA-256 digests', () => {
    const hash1 = computeSha256Digest(validConsentText)
    const hash2 = computeSha256Digest(validConsentText)
    const hash3 = computeSha256Digest('متن متفاوت دیگر')

    expect(hash1).toBeDefined()
    expect(hash1.length).toBe(64)
    expect(hash1).toBe(hash2)
    expect(hash1).not.toBe(hash3)
  })

  it('seals a document signature with HMAC token and valid RFC 3339 timestamp', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)

    expect(envelope.algorithm).toBe('SHA-256/HMAC-VERIFIED')
    expect(envelope.documentHashSha256).toBe(computeSha256Digest(validConsentText.trim()))
    expect(envelope.signerNationalId).toBe(patientNationalId)
    expect(envelope.signatureDataUrl).toBe(dummySignatureUrl)
    expect(envelope.tamperProofToken).toBeDefined()
    expect(envelope.tamperProofToken.length).toBe(64)
    expect(new Date(envelope.signedAtIso).getTime()).not.toBeNaN()
  })

  it('successfully verifies an untampered document signature', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)
    const result = verifyDocumentSignature(envelope, validConsentText)

    expect(result.isValid).toBe(true)
    expect(result.tamperDetected).toBe(false)
    expect(result.statusMessageFa).toContain('امضای معتبر و ضد‌جعل')
    expect(result.signedAtPrettyFa).toBeDefined()
  })

  it('detects tampering when document content is modified post-signature', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)
    const alteredConsentText = 'من به عنوان بیمار هیچ رضایتی ندارم و اعتراض دارم.'

    const result = verifyDocumentSignature(envelope, alteredConsentText)

    expect(result.isValid).toBe(false)
    expect(result.tamperDetected).toBe(true)
    expect(result.statusMessageFa).toContain('هشدار امنیتی شدید')
  })

  it('detects tampering when signature base64 data is altered post-signature', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)
    // Manually tamper the envelope's signature
    const forgedEnvelope: CryptographicSignatureEnvelope = {
      ...envelope,
      signatureDataUrl: 'data:image/png;base64,FORGED_IMAGE_DATA_123456789',
    }

    const result = verifyDocumentSignature(forgedEnvelope, validConsentText)

    expect(result.isValid).toBe(false)
    expect(result.tamperDetected).toBe(true)
  })
})
