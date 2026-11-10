import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'

/**
 * MOD-A11Y-007 | Every portaled overlay has to be reachable by the contrast
 * floors in index.css.
 *
 * Those floors are declared as
 * `:root:not(.dark) :is(#root, .app-modal-overlay) .text-slate-500`, i.e. they
 * are descendant selectors that need an ancestor carrying `.app-modal-overlay`.
 * React portals render onto `document.body`, so they are *not* under `#root` —
 * which is the whole reason the class exists: before it, every dialog in the
 * app silently skipped the floors and kept raw Tailwind slate, measuring
 * 1.36:1–4.33:1 on tinted surfaces.
 *
 * The gap that let this regress is that adding the class is opt-in. A new
 * `createPortal` renders a perfectly styled overlay that is exempt from every
 * floor, and nothing complains — the same defect, one component over.
 *
 * This is a source-level invariant rather than a rendered one on purpose: a
 * rendered check could only cover the dialogs a test already knows how to
 * open, which is precisely the set that is easy to forget to update.
 */

const SRC = resolve(process.cwd(), 'src')

function tsxFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...tsxFiles(full))
    else if (entry.endsWith('.tsx') && !entry.includes('.backup.') && !entry.includes('.test.')) out.push(full)
  }
  return out
}

const files = tsxFiles(SRC)

/** `createPortal(` used as a call, not the import specifier. */
function portalCallSites(source: string): number {
  return (source.match(/=\s*createPortal\(|\?\s*createPortal\(|&&\s*createPortal\(|return createPortal\(/g) ?? [])
    .length
}

describe('portal overlays and the contrast floors', () => {
  it('finds the components it claims to', () => {
    // Guards against a vacuous pass if the walk above ever returns nothing.
    expect(files.length).toBeGreaterThan(10)
    expect(portalCallSites(readFileSync(resolve(SRC, 'components/ui.tsx'), 'utf8'))).toBeGreaterThan(0)
  })

  it('has an .app-modal-overlay root for every createPortal call', () => {
    const sources = files.map((f) => ({ file: f, source: readFileSync(f, 'utf8') }))
    const portals = sources.reduce((n, s) => n + portalCallSites(s.source), 0)
    const marked = sources.reduce((n, s) => n + (s.source.match(/app-modal-overlay/g) ?? []).length, 0)

    // A portal can mark more than one element (Modal plus its own confirm
    // dialog), so the invariant is one-way: never fewer marked roots than
    // portal call sites. When this fails, the named file is where to look.
    expect(
      marked,
      `only ${marked} .app-modal-overlay roots for ${portals} createPortal call sites — ` +
        `a portaled overlay is missing the class and is exempt from the contrast floors.`
    ).toBeGreaterThanOrEqual(portals)
  })

  it('only ever puts the class on a className attribute', () => {
    // The floors are keyed on the class attribute. A mention in a comment or a
    // string would make the count above pass for the wrong reason — and would
    // also mean someone thought they had marked an overlay they had not.
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      const total = (source.match(/app-modal-overlay/g) ?? []).length
      if (total === 0) continue

      const onAClassName = (
        source.match(/className=(?:"[^"]*app-modal-overlay[^"]*"|\{`[^`]*app-modal-overlay[^`]*`\})/g) ?? []
      ).length
      expect(
        onAClassName,
        `${file} has ${total} mention(s) of app-modal-overlay but only ${onAClassName} on a className — ` +
          `the rest are in comments or strings and mark nothing.`
      ).toBe(total)
    }
  })
})
