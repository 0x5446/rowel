#!/usr/bin/env node
/**
 * Relay entry point. Reads its whole configuration from the environment so it
 * drops into any container platform without a config file.
 */

import { readFileSync } from 'node:fs'
import { Apns, apnsFromEnv } from './apns.ts'
import { RelayServer } from './server.ts'

const installScript = process.env['ROWEL_INSTALL_SCRIPT']
// Push, when this deployment holds the developer's APNs key. Half a
// configuration stops the process: every push would silently vanish.
const apnsConfig = apnsFromEnv(process.env, path => readFileSync(path, 'utf8'))

const server = new RelayServer({
  port: Number(process.env['PORT'] ?? '8787'),
  host: process.env['HOST'] ?? '0.0.0.0',
  log: (message: string) => { process.stdout.write(`${message}\n`) },
  ...(apnsConfig === undefined ? {} : { apns: new Apns(apnsConfig) }),
  // Off unless it names a file: a relay that hands out the installer turns one
  // compromise into a supply-chain event (see `readInstaller`).
  ...(installScript === undefined ? {} : { installScript: installScript === '' ? null : installScript }),
})

await server.listen()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void server.close().then(() => { process.exit(0) })
  })
}
