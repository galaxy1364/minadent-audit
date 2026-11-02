import net from 'node:net'
import { spawn } from 'node:child_process'

// Inside the disposable browser container, preserve the app's loopback URLs.
// These fixed TCP forwards reach only the two task-owned host services.
for (const port of [54321, 4191]) {
  net
    .createServer((socket) => {
      const upstream = net.connect({ host: 'host.docker.internal', port })
      socket.pipe(upstream)
      upstream.pipe(socket)
      socket.on('error', () => upstream.destroy())
      upstream.on('error', () => socket.destroy())
      socket.on('close', () => upstream.destroy())
      upstream.on('close', () => socket.destroy())
    })
    .listen(port, '127.0.0.1')
}
const child = spawn('npx', ['--yes', 'playwright@1.63.0', 'run-server', '--port', '3000', '--host', '0.0.0.0'], {
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '/ms-playwright' },
  stdio: 'inherit',
})
child.on('exit', (code) => process.exit(code || 0))
