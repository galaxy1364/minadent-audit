import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { APP_VERSION } from './appVersion'

const rootDir = resolve(__dirname, '../..')
const publicDir = resolve(rootDir, 'public')

function readPngHeader(filePath: string) {
  const buf = readFileSync(filePath)
  const magic = buf.subarray(0, 8)
  const expectedMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  expect(magic.equals(expectedMagic)).toBe(true)
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  const bitDepth = buf[24]
  const colorType = buf[25]
  const interlace = buf[28]
  return { width, height, bitDepth, colorType, interlace, size: buf.length }
}

describe('iOS & Android Home-Screen Icons and PWA Manifest (Truecolor 24-bit RGB)', () => {
  const expectedIcons: Array<[string, number, number]> = [
    ['apple-touch-icon.png', 180, 180],
    ['apple-touch-icon-precomposed.png', 180, 180],
    ['apple-touch-icon-180x180.png', 180, 180],
    ['apple-touch-icon-180x180-precomposed.png', 180, 180],
    ['apple-touch-icon-167x167.png', 167, 167],
    ['apple-touch-icon-152x152.png', 152, 152],
    ['apple-touch-icon-120x120.png', 120, 120],
    ['icon-192.png', 192, 192],
    ['icon-512.png', 512, 512],
    ['icon-maskable-192.png', 192, 192],
    ['icon-maskable-512.png', 512, 512],
    ['favicon-32.png', 32, 32],
  ]

  it.each(expectedIcons)(
    '%s is a non-interlaced 24-bit Truecolor RGB PNG (%ix%i) with no indexed palette fallback',
    (fileName, expectedW, expectedH) => {
      const fullPath = resolve(publicDir, fileName)
      expect(existsSync(fullPath)).toBe(true)
      const header = readPngHeader(fullPath)
      expect(header.width).toBe(expectedW)
      expect(header.height).toBe(expectedH)
      expect(header.bitDepth).toBe(8)
      // colorType 2 = 24-bit Truecolor RGB (never 3 = indexed palette, which causes "مین" monogram fallback)
      expect(header.colorType).toBe(2)
      expect(header.interlace).toBe(0)
      expect(header.size).toBeGreaterThan(1000)
    }
  )

  it('stamps the current APP_VERSION on all icon and manifest links in index.html and public/manifest.json', () => {
    const html = readFileSync(resolve(rootDir, 'index.html'), 'utf8')
    expect(html).toContain(`/apple-touch-icon.png?v=${APP_VERSION}`)
    expect(html).toContain(`/apple-touch-icon-180x180.png?v=${APP_VERSION}`)
    expect(html).toContain(`/icon-192.png?v=${APP_VERSION}`)
    expect(html).toContain(`/icon-512.png?v=${APP_VERSION}`)
    expect(html).toContain(`/manifest.json?v=${APP_VERSION}`)

    const manifest = JSON.parse(readFileSync(resolve(publicDir, 'manifest.json'), 'utf8'))
    expect(manifest.short_name).toBe('مینادنتال')
    expect(manifest.icons.length).toBeGreaterThanOrEqual(5)
    for (const icon of manifest.icons) {
      expect(icon.src).toContain(`?v=${APP_VERSION}`)
      expect(icon.type).toBe('image/png')
    }
  })

  it('is at version 2.0.2 or higher across appVersion.ts, version.json, and sw.js', () => {
    const parts = APP_VERSION.split('.').map(Number)
    expect(parts[0]).toBeGreaterThanOrEqual(2)
    if (parts[0] === 2 && parts[1] === 0) {
      expect(parts[2]).toBeGreaterThanOrEqual(2)
    }

    const versionJson = JSON.parse(readFileSync(resolve(publicDir, 'version.json'), 'utf8'))
    expect(versionJson.version).toBe(APP_VERSION)

    const swJs = readFileSync(resolve(publicDir, 'sw.js'), 'utf8')
    expect(swJs).toContain(`const CACHE_NAME = 'minadent-v${APP_VERSION}'`)
  })
})
