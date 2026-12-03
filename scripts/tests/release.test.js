/**
 * The release edit, against a throwaway copy of the files it touches.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WORKSPACES, applyRelease, isNewer, notesFor, releaseChangelog } from '../release.mjs'

const CHANGELOG = `# Changelog

Intro.

## Unreleased

- **Something users notice.** Said plainly.

## 0.2.2 — 2026-12-01

- Old news.
`

function fixture(t, { version = '0.2.2', ref = '0.2.2', changelog = CHANGELOG, skew } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rowel-release-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const dir of WORKSPACES) {
    mkdirSync(join(root, dir))
    const v = dir === skew ? '0.0.1' : version
    writeFileSync(join(root, dir, 'package.json'), JSON.stringify({ name: `@rowel/${dir}`, version: v, dependencies: { x: '*' } }, undefined, 2) + '\n')
  }
  writeFileSync(join(root, 'install.sh'), `#!/bin/sh\nREF="\${ROWEL_REF:-v${ref}}"\necho "$REF"\n`)
  writeFileSync(join(root, 'CHANGELOG.md'), changelog)
  return root
}

const read = (root, path) => readFileSync(join(root, path), 'utf8')

test('a release moves every version, install.sh and the changelog together', (t) => {
  const root = fixture(t)
  assert.equal(applyRelease(root, '0.2.3', '2026-12-09'), '0.2.2')
  for (const dir of WORKSPACES) {
    const manifest = JSON.parse(read(root, `${dir}/package.json`))
    assert.equal(manifest.version, '0.2.3', dir)
    assert.deepEqual(manifest.dependencies, { x: '*' }, 'internal "*" dependencies are left alone')
  }
  assert.match(read(root, 'install.sh'), /REF="\$\{ROWEL_REF:-v0\.2\.3\}"/u)
  const changelog = read(root, 'CHANGELOG.md')
  assert.match(changelog, /## Unreleased\n\n## 0\.2\.3 — 2026-12-09\n\n- \*\*Something users notice/u)
  assert.equal(notesFor(changelog, '0.2.3'), '- **Something users notice.** Said plainly.')
  assert.equal(notesFor(changelog, '0.2.2'), '- Old news.')
})

test('nothing is written when a check fails', (t) => {
  const root = fixture(t, { ref: '0.2.1' })
  const before = read(root, 'protocol/package.json')
  assert.throws(() => applyRelease(root, '0.2.3', '2026-12-09'), /install\.sh installs v0\.2\.1/u)
  assert.equal(read(root, 'protocol/package.json'), before)
})

test('a release nobody has described is refused', () => {
  assert.throws(() => releaseChangelog(CHANGELOG.replace('- **Something users notice.** Said plainly.\n', ''), '0.2.3', 'd'), /empty/u)
  assert.throws(() => releaseChangelog('# Changelog\n\n## 0.2.2 — d\n\n- x\n', '0.2.3', 'd'), /no "## Unreleased"/u)
})

test('the version has to move forward, and the workspaces have to agree first', (t) => {
  assert.throws(() => applyRelease(fixture(t), '0.2.2', 'd'), /does not come after/u)
  assert.throws(() => applyRelease(fixture(t), '0.2.10-rc.1', 'd'), /not X\.Y\.Z/u)
  assert.throws(() => applyRelease(fixture(t, { skew: 'relay' }), '0.2.3', 'd'), /workspaces disagree/u)
  assert.equal(isNewer('0.2.10', '0.2.9'), true, 'compared as numbers, not text')
  assert.equal(isNewer('1.0.0', '0.9.9'), true)
  assert.equal(isNewer('0.2.2', '0.2.3'), false)
})
