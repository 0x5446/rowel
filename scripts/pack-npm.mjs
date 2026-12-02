#!/usr/bin/env node
/**
 * Pack the three packages that go to npm: @rowel/protocol, @rowel/bridle and
 * @rowel/bridle-plugin, the last being what `dsh plugin add` installs.
 *
 *   node scripts/pack-npm.mjs [out-dir]      (default .build-tmp/npm)
 *
 * In the repository an internal dependency is `*`, and must stay so (see
 * scripts/check-docs.mjs: a pinned number goes stale at the next release). A
 * published `*` would be worse — npm would pair this Bridle with whatever
 * protocol is newest, and the two ends refuse across a version mismatch. So
 * the pin happens here, on a copy: every `@rowel/*` dependency becomes the
 * one version all three packages share, and a mismatch between them stops the
 * pack instead of shipping.
 *
 * Nothing is published. The script prints the commands, in dependency order,
 * because publishing is a release decision and needs the publisher's npm login.
 */

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(process.argv[2] ?? join(root, '.build-tmp', 'npm'))
// Dependency order: each is published after what it depends on.
const packages = ['protocol', 'bridle', 'dsh-plugin']

const manifests = packages.map(dir => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')))
const version = manifests[0].version
for (const [i, manifest] of manifests.entries()) {
  if (manifest.version !== version) {
    throw new Error(`${packages[i]} is ${manifest.version}, ${packages[0]} is ${version}: release them together`)
  }
}

execFileSync('npx', ['tsc', '-b', ...packages], { cwd: root, stdio: 'inherit' })
mkdirSync(out, { recursive: true })

const tarballs = []
for (const [i, dir] of packages.entries()) {
  const manifest = structuredClone(manifests[i])
  for (const [dep, spec] of Object.entries(manifest.dependencies ?? {})) {
    if (!dep.startsWith('@rowel/')) continue
    if (spec !== '*') throw new Error(`${dir}: ${dep} is "${spec}" in the repository; it should be "*"`)
    manifest.dependencies[dep] = version
  }
  const stage = mkdtempSync(join(tmpdir(), 'rowel-pack-'))
  try {
    for (const entry of manifest.files ?? []) {
      const from = join(root, dir, entry)
      if (!existsSync(from)) throw new Error(`${dir}: "${entry}" is in files but does not exist — build first`)
      cpSync(from, join(stage, entry), { recursive: true })
    }
    for (const extra of ['README.md']) {
      if (existsSync(join(root, dir, extra))) cpSync(join(root, dir, extra), join(stage, extra))
    }
    cpSync(join(root, 'LICENSE'), join(stage, 'LICENSE'))
    writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, undefined, 2) + '\n')
    const name = execFileSync('npm', ['pack', '--silent', '--pack-destination', out], { cwd: stage, encoding: 'utf8' }).trim().split('\n').pop()
    tarballs.push(join(out, name))
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

console.log(`\nPacked ${version}:`)
for (const tarball of tarballs) console.log(`  ${tarball}`)
console.log('\nPublish, in this order:')
for (const tarball of tarballs) console.log(`  npm publish ${tarball} --access public`)
