/**
 * `bridle relay`: choosing the Relay a machine registers at, without a flag —
 * Bridle inside dsh has no command line to put `--relay` on.
 */

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'cli.js')

function home(t) {
  const dir = mkdtempSync(join(tmpdir(), 'rowel-relay-cmd-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
    env: { PATH: process.env.PATH, HOME: dir, ROWEL_HOME: join(dir, 'rowel') },
    encoding: 'utf8',
    timeout: 10_000,
  })
  const relayUrl = () => JSON.parse(readFileSync(join(dir, 'rowel', 'bridle.json'), 'utf8')).relayUrl
  return { run, relayUrl }
}

test('bridle relay cn moves the machine to the mainland China relay, and default moves it back', (t) => {
  const { run, relayUrl } = home(t)
  const shown = run('relay')
  assert.equal(shown.status, 0, shown.stderr)
  assert.match(shown.stdout, /relay\s+wss:\/\/rowel-relay\.novabox\.ai/u)

  const cn = run('relay', 'cn')
  assert.equal(cn.status, 0, cn.stderr)
  assert.match(cn.stdout, /Relay set to wss:\/\/relay\.maodou\.me/u)
  assert.match(cn.stdout, /next time Bridle starts/u, 'nothing is running, so nothing needs a restart')
  assert.equal(relayUrl(), 'wss://relay.maodou.me')

  assert.match(run('relay', 'cn').stdout, /Already using/u)
  run('relay', 'default')
  assert.equal(relayUrl(), 'wss://rowel-relay.novabox.ai')
  run('relay', 'wss://relay.example.org')
  assert.equal(relayUrl(), 'wss://relay.example.org', 'a self-hosted relay by address')
})

test('bridle relay refuses something that is not a relay, and changes nothing', (t) => {
  const { run, relayUrl } = home(t)
  run('relay')
  const before = relayUrl()
  const bad = run('relay', 'mars')
  assert.equal(bad.status, 1)
  assert.match(bad.stdout, /is not a relay/u)
  assert.equal(relayUrl(), before)
})
