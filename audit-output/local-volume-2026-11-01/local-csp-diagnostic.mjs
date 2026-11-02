import http from 'node:http'

// Frontend bytes pass through unchanged. Only a stricter connect policy is
// added, so WebKit can be tested without intercepting every API request.
const restricted = "connect-src 'self' http://127.0.0.1:54321 ws://127.0.0.1:54321"
http
  .createServer((request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405)
      response.end()
      return
    }
    if (request.url === '/__indexeddb_probe') {
      response.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': restricted })
      response.end(
        '<!doctype html><title>Local storage engine probe</title><main>Isolated test database, no application records</main>'
      )
      return
    }
    const upstream = http.request(
      {
        hostname: '127.0.0.1',
        port: 4191,
        method: request.method,
        path: request.url,
        headers: { ...request.headers, host: '127.0.0.1:4191' },
      },
      (remote) => {
        const headers = { ...remote.headers }
        const previous = headers['content-security-policy']
        headers['content-security-policy'] = [
          ...(Array.isArray(previous) ? previous : previous ? [previous] : []),
          restricted,
        ]
        response.writeHead(remote.statusCode || 502, headers)
        remote.pipe(response)
      }
    )
    upstream.on('error', () => {
      if (!response.headersSent) response.writeHead(502)
      response.end('Local preview unavailable')
    })
    upstream.end()
  })
  .listen(4193, '127.0.0.1', () =>
    console.log(
      'Read-only local frontend proxy on http://127.0.0.1:4193; backend connections restricted to local Supabase by CSP'
    )
  )
