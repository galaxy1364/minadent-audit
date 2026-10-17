import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

/**
 * MOD-SEC-001 | The pre-paint theme script must be allowed by the shipped CSP.
 *
 * `index.html` toggles the `dark` class before React boots, so a dark-mode user
 * does not see a light frame on every cold load. That only works while the
 * browser executes the script, and the deployed policy is
 * `script-src 'self'` with no `'unsafe-inline'` — so the script is authorised by
 * a SHA-256 hash of its own text, not by a blanket exemption.
 *
 * This matters more than it looks. The e2e suite runs `vite preview`, which
 * does not read `vercel.json`, so locally there is no CSP at all: the
 * dark-theme accessibility gate passes whether or not the deployed policy
 * permits the script. Without this test the two can drift apart silently and
 * the regression only shows up in production, as a light flash on a dark-mode
 * device — with the gate still green.
 *
 * The failure it catches is the tempting "fix": adding `'unsafe-inline'` to
 * `script-src`, which would make the script run and simultaneously void the
 * policy's main XSS mitigation. So that is asserted against here too.
 */

const ROOT = process.cwd()
const INDEX_HTML = resolve(ROOT, 'index.html')

/** Both deployed configs. They must not disagree about the policy. */
const CSP_CONFIGS = [
  { label: 'root vercel.json', file: resolve(ROOT, '..', 'vercel.json') },
  { label: 'artifacts/minadent/vercel.json', file: resolve(ROOT, 'vercel.json') },
]

/**
 * Every inline `<script>` body, hashed exactly as the browser hashes it: the
 * text between the tags, including surrounding newlines and indentation.
 */
function inlineScriptBodies(html: string): string[] {
  const bodies: string[] = []
  const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g
  for (const m of html.matchAll(re)) {
    const attrs = m[1] ?? ''
    // A nonce or hash source would authorise the script without a CSP entry.
    if (/\bnonce=|\bsha256=/.test(attrs)) continue
    bodies.push(m[2] ?? '')
  }
  return bodies
}

function cspOf(file: string): string {
  const json = JSON.parse(readFileSync(file, 'utf8')) as {
    headers?: Array<{ headers?: Array<{ key: string; value: string }> }>
  }
  const header = json.headers
    ?.flatMap((h) => h.headers ?? [])
    .find((h) => h.key.toLowerCase() === 'content-security-policy')
  if (!header) throw new Error(`no Content-Security-Policy header in ${file}`)
  return header.value
}

function scriptSrcOf(csp: string): string {
  const match = csp.match(/script-src([^;]*)/)
  if (!match) throw new Error(`no script-src directive in: ${csp}`)
  return match[1]
}

describe('inline scripts vs the deployed CSP', () => {
  const html = readFileSync(INDEX_HTML, 'utf8')
  const bodies = inlineScriptBodies(html)

  it('finds the pre-paint theme script it is meant to guard', () => {
    // If this ever fails, the extractor is wrong or the script moved — either
    // way the checks below would be passing vacuously.
    expect(bodies.some((b) => b.includes('minadent-dark'))).toBe(true)
  })

  it.each(CSP_CONFIGS.filter((c) => existsSync(c.file)))(
    '$label authorises every inline script by hash',
    ({ file }) => {
      const scriptSrc = scriptSrcOf(cspOf(file))

      for (const body of bodies) {
        const hash = createHash('sha256').update(body, 'utf8').digest('base64')
        expect(
          scriptSrc,
          `inline script is not authorised in ${file}. Add 'sha256-${hash}' to script-src ` +
            `(or re-derive it — do NOT add 'unsafe-inline' to make this pass).`,
        ).toContain(`'sha256-${hash}'`)
      }
    },
  )

  it.each(CSP_CONFIGS.filter((c) => existsSync(c.file)))(
    '$label does not exempt script-src wholesale',
    ({ file }) => {
      const scriptSrc = scriptSrcOf(cspOf(file))
      expect(
        scriptSrc,
        `script-src in ${file} allows 'unsafe-inline', which would void the hash-based ` +
          `exemption that keeps the pre-paint script working.`,
      ).not.toContain("'unsafe-inline'")
    },
  )

  it('keeps the two deployed policies identical', () => {
    const existing = CSP_CONFIGS.filter((c) => existsSync(c.file))
    if (existing.length < 2) return
    const [first, ...rest] = existing.map((c) => cspOf(c.file))
    for (const other of rest) {
      expect(other, 'the two vercel.json CSPs must not drift apart').toBe(first)
    }
  })
})
