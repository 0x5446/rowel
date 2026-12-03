#!/usr/bin/env node
/**
 * Apply a release to the working tree: the one mechanical edit every release
 * makes, in one place, so none of its parts can be forgotten.
 *
 *   node scripts/release.mjs 0.2.3            bump everything to 0.2.3
 *   node scripts/release.mjs --notes 0.2.3    print that version's CHANGELOG section
 *
 * A release moves five things together, and 0.1.3 and 0.1.4 both shipped with
 * one of them left behind:
 *   - the version of every workspace package (protocol, bridle, dsh-plugin,
 *     relay, e2e) — the protocol refuses across a version mismatch;
 *   - package-lock.json;
 *   - install.sh's default ROWEL_REF, which is what `curl … | sh` installs;
 *   - CHANGELOG.md: `## Unreleased` becomes `## X.Y.Z — date`, and a fresh,
 *     empty `## Unreleased` goes on top for the next one.
 * The tag, the npm packages and the GitHub Release follow from these in
 * .github/workflows/release.yml, which is where this normally runs.
 *
 * It refuses rather than guesses: a version that does not move forward, a
 * CHANGELOG with nothing under Unreleased (a release nobody can describe), or
 * workspaces that already disagree with each other.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The workspaces that are released together, in one version. */
export const WORKSPACES = ['protocol', 'bridle', 'dsh-plugin', 'relay', 'e2e']

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/u
const REF = /REF="\$\{ROWEL_REF:-v([^}"]+)\}"/u

/**
 * @param {string} version - `X.Y.Z`.
 * @returns {number[]} its three numbers.
 */
function parse(version) {
  const match = VERSION.exec(version)
  if (match === null) throw new Error(`"${version}" is not X.Y.Z`)
  return match.slice(1).map(Number)
}

/** @returns {boolean} whether `a` comes after `b`. */
export function isNewer(a, b) {
  const [x, y] = [parse(a), parse(b)]
  for (let i = 0; i < 3; i += 1) {
    if (x[i] !== y[i]) return x[i] > y[i]
  }
  return false
}

/**
 * The version all workspaces share.
 * @param {string} root - repository root.
 * @returns {string} the version.
 */
export function currentVersion(root) {
  const versions = WORKSPACES.map(dir => [dir, JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).version])
  const distinct = new Set(versions.map(([, v]) => v))
  if (distinct.size !== 1) throw new Error(`workspaces disagree: ${versions.map(([d, v]) => `${d} ${v}`).join(', ')}`)
  return versions[0][1]
}

/**
 * The body of one `## ` section of the changelog.
 * @param {string} changelog - CHANGELOG.md text.
 * @param {RegExp} heading - matches the section's heading line.
 * @returns {{ start: number, end: number, body: string } | undefined}
 */
function section(changelog, heading) {
  const lines = changelog.split('\n')
  const start = lines.findIndex(line => heading.test(line))
  if (start < 0) return undefined
  let end = lines.findIndex((line, i) => i > start && line.startsWith('## '))
  if (end < 0) end = lines.length
  return { start, end, body: lines.slice(start + 1, end).join('\n').trim() }
}

/**
 * The notes for one released version.
 * @param {string} changelog - CHANGELOG.md text.
 * @param {string} version - `X.Y.Z`.
 * @returns {string} the section's body.
 */
export function notesFor(changelog, version) {
  const found = section(changelog, new RegExp(`^## ${version.replaceAll('.', '\\.')} — `, 'u'))
  if (found === undefined || found.body === '') throw new Error(`CHANGELOG.md has no notes for ${version}`)
  return found.body
}

/**
 * Turn `## Unreleased` into the release's heading and open a new one.
 * @param {string} changelog - CHANGELOG.md text.
 * @param {string} version - `X.Y.Z`.
 * @param {string} date - `YYYY-MM-DD`.
 * @returns {string} the new text.
 */
export function releaseChangelog(changelog, version, date) {
  const unreleased = section(changelog, /^## Unreleased\s*$/u)
  if (unreleased === undefined) throw new Error('CHANGELOG.md has no "## Unreleased" section')
  if (!/^- /mu.test(unreleased.body)) {
    throw new Error('"## Unreleased" in CHANGELOG.md is empty — say what this release changes first')
  }
  const lines = changelog.split('\n')
  lines.splice(unreleased.start, 1, '## Unreleased', '', `## ${version} — ${date}`)
  return lines.join('\n')
}

/**
 * Apply the release to the files under `root`. Does not touch the lockfile or
 * git; the CLI below does those.
 * @param {string} root - repository root.
 * @param {string} version - `X.Y.Z`.
 * @param {string} date - `YYYY-MM-DD`.
 * @returns {string} the version released from.
 */
export function applyRelease(root, version, date) {
  const from = currentVersion(root)
  if (!isNewer(version, from)) throw new Error(`${version} does not come after ${from}`)

  const changelogPath = join(root, 'CHANGELOG.md')
  const changelog = releaseChangelog(readFileSync(changelogPath, 'utf8'), version, date)

  const installPath = join(root, 'install.sh')
  const install = readFileSync(installPath, 'utf8')
  const ref = REF.exec(install)
  if (ref === null) throw new Error('install.sh has no REF="${ROWEL_REF:-v…}" line')
  if (ref[1] !== from) throw new Error(`install.sh installs v${ref[1]} but the packages are ${from}`)

  // Every check passes before anything is written.
  for (const dir of WORKSPACES) {
    const path = join(root, dir, 'package.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.version = version
    writeFileSync(path, JSON.stringify(manifest, undefined, 2) + '\n')
  }
  writeFileSync(installPath, install.replace(REF, `REF="\${ROWEL_REF:-v${version}}"`))
  writeFileSync(changelogPath, changelog)
  return from
}

// --- CLI ---------------------------------------------------------------------

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const args = process.argv.slice(2)
  try {
    if (args[0] === '--notes') {
      process.stdout.write(notesFor(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), args[1] ?? currentVersion(root)) + '\n')
    } else if (args.length === 1) {
      const version = args[0]
      try {
        execFileSync('git', ['rev-parse', '-q', '--verify', `refs/tags/v${version}`], { cwd: root, stdio: 'ignore' })
        throw new Error(`tag v${version} already exists`)
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('tag ')) throw error
      }
      const date = new Date().toISOString().slice(0, 10)
      const from = applyRelease(root, version, date)
      execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit' })
      process.stdout.write(`released ${from} → ${version} in the working tree; review with git diff\n`)
    } else {
      throw new Error('usage: node scripts/release.mjs <X.Y.Z> | --notes [X.Y.Z]')
    }
  } catch (error) {
    process.stderr.write(`release: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(1)
  }
}
