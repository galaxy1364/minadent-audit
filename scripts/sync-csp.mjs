import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(resolve(root, 'artifacts/minadent/index.html'), 'utf8')
const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter((m) => !/type\s*=\s*["'](?:application\/ld\+json|application\/json)["']/i.test(m[1]))
  .map((m) => `'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`)
for (const file of ['vercel.json', 'artifacts/minadent/vercel.json']) {
  const target = resolve(root, file)
  const config = JSON.parse(readFileSync(target, 'utf8'))
  for (const group of config.headers ?? []) {
    for (const header of group.headers ?? []) {
      if (header.key.toLowerCase() !== 'content-security-policy') continue
      header.value = header.value.replace(/script-src[^;]*/, `script-src 'self' ${hashes.join(' ')}`)
    }
  }
  writeFileSync(target, JSON.stringify(config, null, 2) + '\n')
}
