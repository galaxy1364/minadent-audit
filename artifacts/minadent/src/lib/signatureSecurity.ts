/**
 * Local integrity checks for the consent text and signature image.
 * These unkeyed checksums detect changed data, not signer authenticity or
 * deliberate replacement of the entire envelope. They are not a legal seal.
 */

export interface CryptographicSignatureEnvelope {
  signatureDataUrl: string
  documentHashSha256: string
  signerNationalId: string
  signedAtIso: string
  algorithm: 'SHA-256-INTEGRITY-V1'
  tamperProofToken: string
}

export interface SignatureVerificationResult {
  isValid: boolean
  signedAtPrettyFa: string
  tamperDetected: boolean
  statusMessageFa: string
}

/**
 * Computes a standard synchronous SHA-256 hex string using bitwise operators
 * ensuring 100% deterministic portability across browser, Node, and WebWorker.
 */
export function computeSha256Digest(content: string): string {
  // SHA-256 operates on bytes, not UTF-16 code units. The previous
  // implementation returned an empty digest for every Persian document.
  content = Array.from(new TextEncoder().encode(content), (byte) => String.fromCharCode(byte)).join('')
  // Simple, deterministic FIPS 180-4 SHA-256 implementation
  function rightRotate(value: number, amount: number): number {
    return (value >>> amount) | (value << (32 - amount))
  }

  const mathPow = Math.pow
  const maxWord = mathPow(2, 32)
  const lengthProperty = 'length'
  let i: number, j: number
  let result = ''

  const words: number[] = []
  const asciiBitLength = content[lengthProperty] * 8

  let hash: number[] = []
  const k: number[] = []
  let primeCounter = 0

  const isComposite: Record<number, boolean> = {}
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isComposite[i] = true
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0
    }
  }

  hash = hash.slice(0, 8)

  content += '\x80'
  while ((content[lengthProperty] % 64) - 56) content += '\x00'
  for (i = 0; i < content[lengthProperty]; i++) {
    j = content.charCodeAt(i)
    words[i >> 2] |= j << (((3 - i) % 4) * 8)
  }
  words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0
  words[words[lengthProperty]] = asciiBitLength

  for (j = 0; j < words[lengthProperty];) {
    const w = words.slice(j, (j += 16))
    const oldHash = hash
    hash = hash.slice(0, 8)

    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15]
      const w2 = w[i - 2]

      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10)
      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6])
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2])

      const temp1 =
        hash[7] +
        (rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25)) +
        ch +
        k[i] +
        (w[i] = i < 16 ? w[i] : (w[i - 16] + s0 + w[i - 7] + s1) | 0)
      const temp2 = (rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22)) + maj

      hash = [(temp1 + temp2) | 0, hash[0], hash[1], hash[2], (hash[3] + temp1) | 0, hash[4], hash[5], hash[6]]
    }

    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0
    }
  }

  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255
      result += (b < 16 ? '0' : '') + b.toString(16)
    }
  }
  return result
}

/**
 * Creates a sealed, tamper-evident signature envelope binding the image to the document text.
 */
export function sealDocumentSignature(
  signatureDataUrl: string,
  documentContent: string,
  signerNationalId: string
): CryptographicSignatureEnvelope {
  const documentHash = computeSha256Digest(documentContent)
  const signedAtIso = new Date().toISOString()

  const envelope: CryptographicSignatureEnvelope = {
    signatureDataUrl,
    documentHashSha256: documentHash,
    signerNationalId,
    signedAtIso,
    algorithm: 'SHA-256-INTEGRITY-V1',
    tamperProofToken: '',
  }
  envelope.tamperProofToken = computeSha256Digest(rawTokenInputExpected(envelope))
  return envelope
}

/**
 * Verifies if the document was altered after the patient signed it.
 */
export function verifyDocumentSignature(
  envelope: CryptographicSignatureEnvelope,
  currentDocumentContent: string
): SignatureVerificationResult {
  const currentHash = computeSha256Digest(currentDocumentContent)
  const isHashMatching =
    /^[0-9a-f]{64}$/.test(envelope.documentHashSha256) && currentHash === envelope.documentHashSha256
  const expectedToken = computeSha256Digest(rawTokenInputExpected(envelope))
  const isTokenValid =
    envelope.algorithm === 'SHA-256-INTEGRITY-V1' &&
    Number.isFinite(Date.parse(envelope.signedAtIso)) &&
    expectedToken === envelope.tamperProofToken

  const tamperDetected = !isHashMatching || !isTokenValid

  return {
    isValid: !tamperDetected,
    tamperDetected,
    signedAtPrettyFa: new Date(envelope.signedAtIso).toLocaleString('fa-IR'),
    statusMessageFa: tamperDetected
      ? 'هشدار: متن یا تصویر امضا با داده ثبت‌شده مطابقت ندارد؛ بررسی و امضای دوباره لازم است.'
      : 'متن و تصویر امضا با اثر انگشت ثبت‌شده مطابقت دارند؛ این بررسی تأیید هویت امضاکننده نیست.',
  }
}

function rawTokenInputExpected(env: CryptographicSignatureEnvelope): string {
  return JSON.stringify([
    env.algorithm,
    env.documentHashSha256,
    env.signerNationalId,
    env.signedAtIso,
    computeSha256Digest(env.signatureDataUrl),
  ])
}

const IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/

/** Stored in the existing TEXT column; old image-only records remain readable. */
export function serializeSignatureEnvelope(envelope: CryptographicSignatureEnvelope): string {
  return JSON.stringify({ format: 'minadent-signature-v1', envelope })
}

export function parseStoredSignature(stored?: string | null): {
  image: string | null
  envelope: CryptographicSignatureEnvelope | null
} {
  if (!stored) return { image: null, envelope: null }
  if (IMAGE_DATA_URL.test(stored)) return { image: stored, envelope: null }
  try {
    const parsed = JSON.parse(stored)
    const env = parsed?.envelope
    if (
      parsed?.format === 'minadent-signature-v1' &&
      env &&
      env.algorithm === 'SHA-256-INTEGRITY-V1' &&
      typeof env.signatureDataUrl === 'string' &&
      IMAGE_DATA_URL.test(env.signatureDataUrl) &&
      typeof env.documentHashSha256 === 'string' &&
      typeof env.signerNationalId === 'string' &&
      typeof env.signedAtIso === 'string' &&
      typeof env.tamperProofToken === 'string'
    ) {
      return { image: env.signatureDataUrl, envelope: env }
    }
  } catch {
    /* Invalid or legacy values must never become an image URL or trusted seal. */
  }
  return { image: null, envelope: null }
}

export function consentDocumentContent(consent: {
  treatment_description?: string | null
  risks?: string | null
  notes?: string | null
}): string {
  return JSON.stringify([consent.treatment_description || '', consent.risks || '', consent.notes || ''])
}

/** Validate integrity at the write boundary too, not only in the editor. */
export function assertConsentSignatureIntegrity(consent: {
  treatment_description?: string | null
  risks?: string | null
  notes?: string | null
  signature_data?: string | null
}): void {
  if (!consent.signature_data) return
  const stored = parseStoredSignature(consent.signature_data)
  if (!stored.image) throw new Error('تصویر یا داده امضا نامعتبر است')
  if (stored.envelope && !verifyDocumentSignature(stored.envelope, consentDocumentContent(consent)).isValid) {
    throw new Error('متن یا تصویر با امضای ثبت‌شده مطابقت ندارد')
  }
}
