// Imports
// -----------------------------------------------------------------------------
// Node.js
import assert from 'node:assert/strict'
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
  access,
} from 'node:fs/promises'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'

// External
import {
  build,
  capabilities,
  help,
  manual,
  mcp,
  PannonicoError,
  readCapabilities,
  scaffold,
  version,
  watch,
} from 'pannonico'

// Types
import type { PannonicoCapabilities, PannonicoProcess } from 'pannonico'

// Constants
// -----------------------------------------------------------------------------
const EDITION = process.argv[2]
const WASI = process.env['PANNONICO_FORCE_WASI'] === '1'
const KEYS = process.argv[3]!

// Functions
// -----------------------------------------------------------------------------
/** Reserve an OS-selected test port briefly so fixtures do not depend on a developer's fixed port. */
const freePort = async (): Promise<number> => {
  const server = net.createServer()
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address() as net.AddressInfo
  await new Promise<void>((resolve, reject) =>
    server.close(error => (error ? reject(error) : resolve())),
  )
  return address.port
}

/** Poll only this controlled test server while allowing the existing watcher to observe a write. */
const waitForPage = async (url: string, text: string): Promise<void> => {
  // This test budget covers startup and filesystem polling, not product retry policy.
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      if ((await (await fetch(url)).text()).includes(text)) return
    } catch {
      /* The server may still be starting. */
    }
    await delay(50)
  }
  throw new Error('API watch did not serve the expected fixture state')
}

/** Connect a real MCP initialization request and close its caller-owned input after the response. */
const initializeMcp = async (session: PannonicoProcess): Promise<void> => {
  const completed = session.completed
  session.child.stderr?.resume()
  try {
    const initialized = new Promise<void>((resolve, reject) => {
      let input = ''
      session.child.stdout?.setEncoding('utf8').on('data', (chunk: string) => {
        input += chunk
        let newline: number
        while ((newline = input.indexOf('\n')) >= 0) {
          const message = JSON.parse(input.slice(0, newline))
          input = input.slice(newline + 1)
          if (message.id === 1) {
            if (message.error || !message.result?.serverInfo)
              reject(new Error('MCP initialization failed'))
            else resolve()
          }
        }
      })
      completed.then(
        () => reject(new Error('MCP closed before initialization')),
        reject,
      )
    })
    // MCP's initialization envelope negotiates the protocol before any tools run.
    session.child.stdin?.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'pannonico-api-test', version: '1' },
        },
      }) + '\n',
    )
    await initialized
    session.child.stdin?.end()
    await completed
  } finally {
    if (session.child.exitCode === null && !session.child.killed)
      session.child.kill()
  }
}

/** Read the native stream through the installed launcher. A browser request
 * immediately after ready verifies the bind. SIGTERM must reach the native
 * listener and allow its final event through before the launcher exits. */
const checkEditorWatch = async (root: string): Promise<void> => {
  const port = await freePort()
  const { child, completed } = watch({ root, port, editorEvents: true })
  const observed = completed.catch(error => error)
  child.stderr!.resume()
  const events: string[] = []
  try {
    for await (const line of createInterface({ input: child.stdout! })) {
      const record = JSON.parse(line)
      events.push(record.event)
      assert.equal(record.v, 1)
      assert.equal(record.seq, events.length)
      assert.equal(record.mode, 'watch')
      if (record.event === 'buildFinished') {
        assert.equal(record.report.schemaVersion, 1)
        assert.equal(record.report.success, true)
      }
      if (record.event === 'ready') {
        assert.equal(record.origin, `http://127.0.0.1:${port}`)
        assert.equal(record.buildId, 1)
        const page = await fetch(record.origin)
        assert.ok(page.ok)
        const html = await page.text()
        assert.match(html, /Updated/)
        // The Pro fixture enables signing. The server must preserve
        // those bytes, so readiness must agree with actual client injection.
        assert.equal(record.liveReload, html.includes('/__pannonico/events'))
        assert.equal(record.liveReload, EDITION !== 'pro')
        child.kill('SIGTERM')
      }
      if (record.event === 'error') throw new Error(record.message)
    }
    assert.deepEqual(events, [
      'buildStarted',
      'buildFinished',
      'ready',
      'stopped',
    ])
    assert.equal((await completed).exitCode, 0)
  } finally {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM')
    await observed
  }
}

// Acceptance
// -----------------------------------------------------------------------------
// The installed scaffold checks every ancestor. Use the physical temp
// parent because macOS reports the system temp directory through /var.
const SCRATCH = await mkdtemp(
  path.join(await realpath(os.tmpdir()), 'pannonico-api-installed-'),
)
try {
  const leaf = '--site č'
  const root = path.join(SCRATCH, leaf)
  await mkdir(root)
  const execution = { cwd: SCRATCH }
  assert.ok((await version()).stdout.includes(`(${EDITION},`))
  assert.ok((await capabilities()).stdout.includes('html-generation'))
  const info: PannonicoCapabilities = await readCapabilities(execution)
  assert.equal(info.schemaVersion, 1)
  assert.equal(info.edition, EDITION)
  assert.equal(info.target === 'wasip1-wasm', WASI)
  assert.equal(info.capabilities['html-generation'], 1)
  assert.equal(info.capabilities['manual'], 2)
  assert.equal(info.capabilities['watch'], WASI ? undefined : 1)
  assert.equal(info.capabilities['editor-events'], WASI ? undefined : 1)
  assert.equal(info.capabilities['dev-server'], WASI ? undefined : 1)
  assert.ok((await help('build')).stdout.length > 0)
  await scaffold({ root: leaf, min: true }, execution)
  await mkdir(path.join(root, 'pages'))
  await mkdir(path.join(root, 'input'))
  await writeFile(
    path.join(root, 'pages', 'index.html'),
    '<!doctype html><html><body>Initial {{.data.person.name}}</body><!-- ordinary-api-comment --></html>',
  )
  await writeFile(path.join(root, 'input', 'person.json'), '{"name":"API"}')
  // Watch reads project configuration rather than invocation data flags.
  // Both native editions need the same input root for the first preview build.
  await writeFile(
    path.join(root, 'pannonico.yaml'),
    'version: 1\npaths:\n  data: input\nsitemap:\n  enabled: false\n',
  )
  await manual({ root: leaf, eject: true }, execution)
  await access(path.join(root, 'documentation', 'README.md'))
  const options = {
    root: leaf,
    data: path.join(leaf, 'input'),
    out: 'output',
    reportJson: path.join(leaf, 'report.json'),
    quiet: true,
    noColor: true,
    ...(!WASI ? { jobs: 2 } : EDITION === 'pro' ? { jobs: 1 } : {}),
  }
  await build(options, execution)
  assert.match(
    await readFile(path.join(root, 'output', 'index.html'), 'utf8'),
    /Initial API/,
  )
  const report = JSON.parse(
    await readFile(path.join(root, 'report.json'), 'utf8'),
  )
  assert.equal(report.schemaVersion, 1)
  assert.equal(report.success, true)
  // Rebuild an existing destination through the installed native and WASI launchers.
  const pagePath = path.join(root, 'output', 'index.html')
  const expected = await readFile(pagePath)
  const stalePath = path.join(root, 'output', 'removed.html')
  await writeFile(stalePath, 'old route')
  const direct = await build({ ...options, turbo: true }, execution)
  assert.match(direct.stderr, /--turbo/)
  assert.deepEqual(await readFile(pagePath), expected)
  await assert.rejects(access(stalePath), { code: 'ENOENT' })
  // A fresh Turbo destination also needs to create its ancestors and route directories.
  await mkdir(path.join(root, 'pages', 'guide'))
  await copyFile(
    path.join(root, 'pages', 'index.html'),
    path.join(root, 'pages', 'guide', 'index.html'),
  )
  await build({ ...options, out: 'fresh/site', turbo: true }, execution)
  assert.deepEqual(
    await readFile(path.join(root, 'fresh', 'site', 'guide', 'index.html')),
    expected,
  )
  await build({ ...options, out: 'dry-output', dryRun: true }, execution)
  await assert.rejects(access(path.join(root, 'dry-output')))
  assert.equal(
    JSON.parse(await readFile(path.join(root, 'report.json'), 'utf8')).dryRun,
    true,
  )
  await assert.rejects(
    build({ root, quiet: true, verbose: true }),
    error => error instanceof PannonicoError && error.result?.exitCode === 2,
  )
  // A normal comment makes minification observable; beautification must also
  // change compact input instead of merely accepting a shared option.
  await build({ ...options, out: 'beautified', beautify: true }, execution)
  const beautified = await readFile(
    path.join(root, 'beautified', 'index.html'),
    'utf8',
  )
  assert.match(beautified, /\n  <body>Initial API<\/body>/)
  await build({ ...options, out: 'minified', minify: true }, execution)
  const minified = await readFile(
    path.join(root, 'minified', 'index.html'),
    'utf8',
  )
  assert.equal(minified, '<!doctype html><html><body>Initial API</body></html>')
  if (EDITION === 'free') {
    await assert.rejects(
      help('keys', { cwd: root }),
      error => error instanceof PannonicoError && error.result?.exitCode === 4,
    )
  } else {
    await copyFile(path.join(KEYS, 'key'), path.join(root, 'key'))
    await copyFile(path.join(KEYS, 'key.pub'), path.join(root, 'key.pub'))
    await writeFile(
      path.join(root, 'pannonico.yaml'),
      'version: 1\npaths:\n  data: input\nsite:\n  url: https://example.com\nsigning:\n  enabled: true\n  privateKey: key\n  publicKey: key.pub\n',
    )
    assert.match(
      (await help('keys', { cwd: root })).stdout,
      /_pannonico\.example\.com/,
    )
  }
  await initializeMcp(mcp({ root }))
  if (WASI) {
    await assert.rejects(
      watch({ root }).completed,
      error => error instanceof PannonicoError && error.result?.exitCode === 4,
    )
  } else if (process.platform !== 'win32') {
    assert.ok((await help('watch')).stdout.length > 0)
    const port = await freePort()
    const session = watch({ root, port, quiet: true })
    const completion = session.completed
    // Observe early failure while waiting for actual HTTP readiness, not spawn.
    const observed = completion.catch(error => error)
    try {
      const url = `http://127.0.0.1:${port}/`
      await waitForPage(url, 'Initial')
      await writeFile(
        path.join(root, 'pages', 'index.html'),
        '<!doctype html><html><body>Updated</body></html>',
      )
      await waitForPage(url, 'Updated')
    } finally {
      session.child.kill('SIGTERM')
      await observed
    }
    assert.equal((await completion).exitCode, 0)
    await checkEditorWatch(root)
  }
} finally {
  await rm(SCRATCH, { recursive: true, force: true })
}
