import { describe, it, expect } from 'vitest'
import {
  computeSha256Digest,
  sealDocumentSignature,
  verifyDocumentSignature,
  CryptographicSignatureEnvelope,
  parseStoredSignature,
  serializeSignatureEnvelope,
} from './signatureSecurity'

describe('Consent document and image integrity checks', () => {
  const dummySignatureUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAA'
  const validConsentText = 'من به عنوان بیمار، کلیه مخاطرات جراحی ایمپلنت و بی حسی را متوجه شده و رضایت کامل دارم.'
  const patientNationalId = '0012345678'

  it('matches independent UTF-8 SHA-256 vectors for ASCII and Persian', () => {
    expect(computeSha256Digest('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(computeSha256Digest('رضایت بیمار')).toBe('59eeeae9999eacfb3ed779472af7be1d4520f92e1c8f7c11017b529385d387eb')
  })

  it('rejects a replacement signature image with exactly the same length', () => {
    const envelope = sealDocumentSignature('data:image/png;base64,AAAA', validConsentText, patientNationalId)
    expect(
      verifyDocumentSignature({ ...envelope, signatureDataUrl: 'data:image/png;base64,BBBB' }, validConsentText).isValid
    ).toBe(false)
  })

  it('computes deterministic and non-empty SHA-256 digests', () => {
    const hash1 = computeSha256Digest(validConsentText)
    const hash2 = computeSha256Digest(validConsentText)
    const hash3 = computeSha256Digest('متن متفاوت دیگر')

    expect(hash1).toBeDefined()
    expect(hash1.length).toBe(64)
    expect(hash1).toBe(hash2)
    expect(hash1).not.toBe(hash3)
  })

  it('records a checksum envelope and valid RFC 3339 timestamp without claiming HMAC', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)

    expect(envelope.algorithm).toBe('SHA-256-INTEGRITY-V1')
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
    expect(result.statusMessageFa).toContain('تأیید هویت امضاکننده نیست')
    expect(result.signedAtPrettyFa).toBeDefined()
  })

  it('detects tampering when document content is modified post-signature', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)
    const alteredConsentText = 'من به عنوان بیمار هیچ رضایتی ندارم و اعتراض دارم.'

    const result = verifyDocumentSignature(envelope, alteredConsentText)

    expect(result.isValid).toBe(false)
    expect(result.tamperDetected).toBe(true)
    expect(result.statusMessageFa).toContain('مطابقت ندارد')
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

  it('persists the document binding in the existing signature text and reads legacy images as unverified', () => {
    const envelope = sealDocumentSignature(dummySignatureUrl, validConsentText, patientNationalId)
    const loaded = parseStoredSignature(serializeSignatureEnvelope(envelope))
    expect(loaded.image).toBe(dummySignatureUrl)
    expect(loaded.envelope).toEqual(envelope)
    expect(verifyDocumentSignature(loaded.envelope!, validConsentText).isValid).toBe(true)
    expect(parseStoredSignature(dummySignatureUrl)).toEqual({ image: dummySignatureUrl, envelope: null })
    expect(parseStoredSignature('javascript:alert(1)')).toEqual({ image: null, envelope: null })
  })
})
