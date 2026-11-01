import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const install = path.join(process.env.LOCALAPPDATA, 'MinadentAudit/tools/ruflo')
const sdk = path.join(install, 'node_modules/@modelcontextprotocol/sdk/dist/esm/client')
const { Client } = await import(pathToFileURL(path.join(sdk, 'index.js')))
const { StdioClientTransport } = await import(pathToFileURL(path.join(sdk, 'stdio.js')))
const cwd = path.join(process.env.LOCALAPPDATA, 'MinadentAudit/ruflo-workspace')
fs.mkdirSync(cwd, { recursive: true })
process.env.RUFLO_DAEMON_AUTOSTART = '0'
const launchArgs = process.argv.includes('--registered')
  ? [path.join(process.env.LOCALAPPDATA, 'MinadentAudit/ruflo-mcp-launcher.mjs')]
  : [path.join(install, 'node_modules/ruflo/bin/ruflo.js'), 'mcp', 'start']
const transport = new StdioClientTransport({ command: process.execPath, args: launchArgs, cwd, stderr: 'pipe' })
const client = new Client({ name: 'minadent-local-acceptance', version: '1.0.0' })
function payload(result) {
  if (result.isError) return null
  try {
    return JSON.parse(result.content.find((item) => item.type === 'text').text)
  } catch {
    return null
  }
}
const report = {
  executedAt: new Date().toISOString(),
  package: 'ruflo@3.71.0',
  scope: 'Isolated local stdio MCP; no clinical data, provider calls or agent execution',
  results: [],
}
const timeout = setTimeout(() => {
  console.error('MCP verification exceeded 90 seconds')
  transport.close()
  process.exitCode = 1
}, 90000)
try {
  await client.connect(transport)
  const all = []
  let cursor
  do {
    const r = await client.listTools(cursor ? { cursor } : {})
    all.push(...r.tools)
    cursor = r.nextCursor
  } while (cursor)
  const relevant = all.filter((t) =>
    /memory.*(store|search|retrieve)|hooks.*route|swarm.*init|agent.*spawn/.test(t.name)
  )
  report.toolCount = all.length
  report.tools = relevant.map((t) => ({ name: t.name, inputSchema: t.inputSchema }))
  report.results.push({
    id: 'MD-TOOL-RUFLO-MCP-001',
    status: all.length ? 'passed' : 'failed',
    observed: { connected: true, toolCount: all.length },
  })
  if (process.argv.includes('--structured')) {
    const args = {
      namespace: 'minadent-acceptance',
      key: 'acceptance-guard',
      dbPath: path.join(cwd, '.swarm/acceptance.db'),
    }
    const expected =
      'Doctor work is independent of patient collections; 27 comprehensive controls remain unapproved; bulk synthetic data stays local.'
    const read = await client.callTool({ name: 'memory_retrieve', arguments: args })
    report.results.push({
      id: 'MD-TOOL-RUFLO-STRUCTURED-READ-001',
      status: payload(read)?.found === true && payload(read)?.value === expected ? 'passed' : 'failed',
      response: read,
    })
    const route = await client.callTool({
      name: 'hooks_route',
      arguments: {
        task: 'Audit local clinic patient authorization with independent API readback',
        useSemanticRouter: false,
      },
    })
    report.results.push({
      id: 'MD-TOOL-RUFLO-ROUTE-001',
      status: payload(route)?.routing?.method === 'keyword' && payload(route)?.matched === true ? 'passed' : 'failed',
      response: route,
    })
    await client.close()
    const transport2 = new StdioClientTransport({
      command: process.execPath,
      args: [path.join(install, 'node_modules/ruflo/bin/ruflo.js'), 'mcp', 'start'],
      cwd,
      stderr: 'pipe',
    })
    const reader = new Client({ name: 'minadent-independent-memory-reader', version: '1.0.0' })
    try {
      await reader.connect(transport2)
      const persisted = await reader.callTool({ name: 'memory_retrieve', arguments: args })
      report.results.push({
        id: 'MD-TOOL-RUFLO-STRUCTURED-PERSIST-001',
        status: payload(persisted)?.found === true && payload(persisted)?.value === expected ? 'passed' : 'failed',
        response: persisted,
      })
    } finally {
      await reader.close()
    }
    report.limitations =
      'The value was stored with the Ruflo CLI --no-embedding. Semantic store/search is not passed; its initial MCP request timed out. Routing is a recommendation, not an executed agent or test.'
  }
  if (process.argv.includes('--exercise')) {
    const namespace = 'minadent-acceptance'
    const key = 'clinic-rules-2026-11-01'
    const value = {
      target: 'galaxy1364/minadent-audit',
      doctorWork:
        'Completed treatment final agreed fee under the recorded contract, independent of clinic collections, installments and guarantees',
      bulkData: 'Local only; preserve clinic records',
      release: '27 comprehensive controls unapproved; no certification',
      latestEvidence: '49 additional real local patient API action checks passed',
    }
    const store = await client.callTool({
      name: 'memory_store',
      arguments: { namespace, key, value, provenance_type: 'system_observation', upsert: true },
    })
    report.results.push({
      id: 'MD-TOOL-RUFLO-STORE-001',
      status: payload(store)?.success === true && payload(store)?.stored === true ? 'passed' : 'failed',
      response: store,
    })
    const retrieve = await client.callTool({ name: 'memory_retrieve', arguments: { namespace, key } })
    const retrieved = JSON.stringify(retrieve)
    report.results.push({
      id: 'MD-TOOL-RUFLO-READ-001',
      status:
        !retrieve.isError && retrieved.includes(value.doctorWork) && retrieved.includes(value.target)
          ? 'passed'
          : 'failed',
      response: retrieve,
    })
    const search = await client.callTool({
      name: 'memory_search',
      arguments: { namespace, query: 'clinic-rules-2026-11-01', threshold: 0, limit: 3 },
    })
    report.results.push({
      id: 'MD-TOOL-RUFLO-SEARCH-001',
      status: !search.isError && JSON.stringify(search).includes(key) ? 'passed' : 'failed',
      response: search,
    })
    const route = await client.callTool({
      name: 'hooks_route',
      arguments: {
        task: 'Audit local clinic patient authorization with independent API readback',
        context: 'No production writes. Local synthetic test data only.',
        useSemanticRouter: false,
      },
    })
    report.results.push({ id: 'MD-TOOL-RUFLO-ROUTE-001', status: route.isError ? 'failed' : 'passed', response: route })
    await client.close()
    const transport2 = new StdioClientTransport({
      command: process.execPath,
      args: [path.join(install, 'node_modules/ruflo/bin/ruflo.js'), 'mcp', 'start'],
      cwd,
      stderr: 'pipe',
    })
    const reader = new Client({ name: 'minadent-independent-memory-reader', version: '1.0.0' })
    try {
      await reader.connect(transport2)
      const persisted = await reader.callTool({ name: 'memory_retrieve', arguments: { namespace, key } })
      report.results.push({
        id: 'MD-TOOL-RUFLO-PERSIST-001',
        status: !persisted.isError && JSON.stringify(persisted).includes(value.doctorWork) ? 'passed' : 'failed',
        response: persisted,
      })
    } finally {
      await reader.close()
    }
  }
} catch (e) {
  report.results.push({ id: 'MD-TOOL-RUFLO-MCP-001', status: 'failed', observed: String(e).slice(0, 700) })
} finally {
  clearTimeout(timeout)
  await client.close().catch(() => {})
  fs.writeFileSync(
    `audit-output/acceptance-2026-11-01/ruflo-mcp-${process.argv.includes('--registered') ? 'registered' : process.argv.includes('--structured') ? 'structured' : process.argv.includes('--exercise') ? 'exercise' : 'discovery'}.json`,
    JSON.stringify(report, null, 2)
  )
  console.log(
    JSON.stringify(
      { toolCount: report.toolCount, results: report.results.map(({ id, status }) => ({ id, status })) },
      null,
      2
    )
  )
  if (report.results.some((r) => r.status === 'failed')) process.exitCode = 1
}
