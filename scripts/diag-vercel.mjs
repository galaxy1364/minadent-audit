import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

console.log('=== VERCEL DEPLOYMENT DIAGNOSTIC ===')

// Check common vercel auth paths
const userHome = homedir()
const possiblePaths = [
  join(userHome, 'AppData', 'Roaming', 'com.vercel.cli', 'auth.json'),
  join(userHome, '.vercel', 'auth.json'),
  join(process.cwd(), '.vercel', 'project.json'),
  join(process.cwd(), '.env.local'),
  join(process.cwd(), 'artifacts', 'minadent', '.env.local')
]

for (const p of possiblePaths) {
  if (existsSync(p)) {
    console.log(`[FOUND] ${p}`)
    try {
      const content = readFileSync(p, 'utf8')
      if (p.endsWith('project.json')) {
        console.log('project.json content:', content)
      } else if (p.includes('auth.json')) {
        const parsed = JSON.parse(content)
        console.log('auth.json keys:', Object.keys(parsed), parsed.token ? 'Has token: YES' : 'No token')
      } else {
        const lines = content.split('\n').filter(l => l.includes('VERCEL'))
        console.log('VERCEL env lines in file:', lines)
      }
    } catch (e) {
      console.log('Error reading file:', e.message)
    }
  } else {
    console.log(`[NOT FOUND] ${p}`)
  }
}

// Check if vercel command is authenticated
try {
  const whoami = execSync('npx --yes vercel whoami', { encoding: 'utf8' }).trim()
  console.log('vercel whoami:', whoami)
} catch (e) {
  console.log('vercel whoami failed:', e.message, e.stdout?.toString(), e.stderr?.toString())
}

// Check git log
try {
  const gitLog = execSync('git log -n 15 --format="%h %ci %s"', { encoding: 'utf8' }).trim()
  console.log('Last 15 commits:\n' + gitLog)
} catch (e) {
  console.log('git log failed:', e.message)
}
