import { readdir, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test'

/**
 * No HTTP server is needed. Requests to the fake loopback origin are fulfilled
 * from an explicitly enumerated audit-only build. NEVER call continue(),
 * fallback(), fetch(), or connectToServer() here: those methods can egress.
 *
 * IMPORTANT: A browser interceptor is NOT an OS/network air-gap. Running this
 * still requires separately verified out-of-band egress containment.
 */
export const AUDIT_ORIGIN = 'http://127.0.0.1:4173' as const
const AUDIT_ORIGIN_URL = new URL(AUDIT_ORIGIN)
const AUDIT_BUNDLE = path.resolve(process.cwd(), 'dist', 'audit-public')
const PROD_BUNDLE = path.resolve(process.cwd(), 'dist', 'public')

const STATIC_EXTENSIONS = new Set([
  '.html', '.js', '.mjs', '.css', '.json', '.txt', '.svg', '.png', '.jpg',
  '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.webmanifest',
  '.wasm', '.avif', '.mp3', '.mp4',
])

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.avif': 'image/avif',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
}


export interface NetworkGuardSession {
  violations: string[]
  servedAssets: string[]
  unhandledMockRequests: string[]
}

export type GuardMode =
  | { kind: 'audit-bundle' }
  | { kind: 'self-test'; documentHtml?: string }

function asPathname(raw: string): string {
  const parsed = new URL(raw)
  if (parsed.origin !== AUDIT_ORIGIN_URL.origin || parsed.username || parsed.password) {
    throw new Error('UNAPPROVED_ORIGIN')
  }
  // Explicitly reject encoded separators or traversal before URL normalization.
  const pathname = decodeURIComponent(parsed.pathname)
  if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').includes('..')) {
    throw new Error('INVALID_PATH')
  }
  return pathname
}

async function listBuildAssets(): Promise<Map<string, string>> {
  // Refuse to silently use the production bundle or a missing build.
  const resolvedRoot = await realpath(AUDIT_BUNDLE)
  if (resolvedRoot === (await realpath(PROD_BUNDLE).catch(() => PROD_BUNDLE))) {
    throw new Error('AUDIT_BUNDLE_ALIASES_PRODUCTION_BUNDLE')
  }
  const rootInfo = await stat(resolvedRoot)
  if (!rootInfo.isDirectory()) throw new Error('AUDIT_BUNDLE_NOT_DIRECTORY')

  const assets = new Map<string, string>()
  async function descend(dir: string, prefix: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error(`SYMLINK_IN_AUDIT_BUNDLE: ${entry.name}`)
      if (entry.name.startsWith('.')) throw new Error(`HIDDEN_FILE_IN_AUDIT_BUNDLE: ${entry.name}`)
      const file = path.join(dir, entry.name)
      const relative = `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        await descend(file, relative)
      } else if (entry.isFile()) {
        if (!STATIC_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          throw new Error(`UNEXPECTED_AUDIT_BUNDLE_FILE: ${relative}`)
        }
        assets.set(relative, file)
      } else {
        throw new Error(`UNEXPECTED_AUDIT_BUNDLE_ENTRY: ${relative}`)
      }
    }
  }
  await descend(resolvedRoot, '')
  if (!assets.has('/index.html')) throw new Error('AUDIT_BUNDLE_MISSING_INDEX_HTML')
  return assets
}

/** Configure routes on the context BEFORE creating the first page. */
export async function installStrictNetworkGuard(
  context: BrowserContext,
  mode: GuardMode = { kind: 'audit-bundle' },
): Promise<NetworkGuardSession> {
  const session: NetworkGuardSession = {
    violations: [],
    servedAssets: [],
    unhandledMockRequests: [],
  }
  if (typeof context.routeWebSocket !== 'function') {
    throw new Error('CRITICAL: Playwright routeWebSocket API is unavailable')
  }
  const assetMap = mode.kind === 'audit-bundle' ? await listBuildAssets() : new Map<string, string>()

  // No WebSocket connection is allowed, even to loopback.
  await context.routeWebSocket('**/*', (ws: WebSocketRoute) => {
    session.violations.push(`[BLOCKED WS] ${ws.url()}`)
    return ws.close()
  })

  await context.route('**/*', async (route: Route) => {
    const request = route.request()
    const url = request.url()
    let pathname: string
    try {
      pathname = asPathname(url)
    } catch {
      session.violations.push(`[BLOCKED HTTP ORIGIN/PATH] ${request.method()} ${url}`)
      await route.abort('blockedbyclient')
      return
    }

    const method = request.method()
    if (method !== 'GET' && method !== 'HEAD') {
      session.violations.push(`[BLOCKED HTTP METHOD] ${method} ${url}`)
      await route.abort('blockedbyclient')
      return
    }

    if (pathname.startsWith('/mock-supabase')) {
      // NO upstream request is ever made. Only two explicitly specified mocks.
      const payload = pathname === '/mock-supabase/auth/v1/user'
        ? { id: '00000000-0000-4000-a000-000000000000', aud: 'authenticated', role: 'authenticated', email: 'demo@minadent.test' }
        : pathname === '/mock-supabase/rest/v1/health'
          ? { status: 'sandbox-healthy' }
          : null
      if (payload === null) {
        session.unhandledMockRequests.push(`[UNKNOWN MOCK] ${method} ${url}`)
        await route.abort('blockedbyclient')
        return
      }
      session.servedAssets.push(`[MOCK] ${method} ${pathname}`)
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) })
      return
    }

    if (mode.kind === 'self-test' && pathname === '/') {
      session.servedAssets.push(`[SELF-TEST HTML] ${url}`)
      await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: mode.documentHtml ?? '<!doctype html><title>Audit self-test</title>' })
      return
    }

    if (mode.kind === 'audit-bundle') {
      const lookup = pathname === '/' ? '/index.html' : pathname
      const file = assetMap.get(lookup)
      if (file) {
        session.servedAssets.push(`[BUNDLE] ${lookup}`)
        // Always status 200; no HTTP redirects, no network forwarding.
        await route.fulfill({ status: 200, path: file, contentType: MIME_TYPES[path.extname(file).toLowerCase()], headers: { 'Cache-Control': 'no-store' } })
        return
      }
    }

    session.violations.push(`[BLOCKED UNLISTED RESOURCE] ${method} ${url}`)
    await route.abort('blockedbyclient')
  })
  return session
}
