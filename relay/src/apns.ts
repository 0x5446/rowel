/**
 * Ringing a phone that is not attached, from the Node Relay.
 *
 * The same contract as relay-worker/src/apns.ts, which explains the design at
 * length: the Relay signs because the developer's key cannot ship in a Bridle;
 * the push carries a constant sentence and the machine's name and nothing else;
 * production is tried first and sandbox only when production calls the token
 * bad; only Apple saying the device is gone is reported back as `dead`. Keep
 * the two in step — a Bridle should not behave differently depending on which
 * relay it dialled.
 *
 * Two things differ, both because this runs in Node rather than a Worker:
 * APNs speaks only HTTP/2, which Node's `fetch` does not, so the request goes
 * through `node:http2`; and the ES256 signature comes from `node:crypto`, which
 * can produce the JOSE (r‖s) encoding directly.
 *
 * Push is optional. A Relay started without APNs settings records nothing,
 * rings nobody, and every other function is unaffected.
 */

import { connect } from 'node:http2'
import { createPrivateKey, sign, type KeyObject } from 'node:crypto'

/** APNs hosts. Production first. */
const HOSTS = ['https://api.push.apple.com', 'https://api.sandbox.push.apple.com'] as const

/** Reuse a provider token for 40 minutes: Apple wants ≥20 between mints and expires them at 60. */
const JWT_LIFETIME_MS = 40 * 60 * 1000

/** The only words the Relay is able to say. */
const ALERT_BODY = 'Your agent is waiting on you.'

/** How long one request to Apple may take. */
const REQUEST_TIMEOUT_MS = 10_000

/** APNs credentials. */
export interface ApnsConfig {
  /** The `.p8` contents. */
  key: string
  /** The key's ten-character id. */
  keyId: string
  /** The paid team's ten-character id. */
  teamId: string
  /** The app's bundle id. */
  topic: string
}

/** Who to ring. */
export interface WakeTarget {
  token: string
  /** Shown after the body, so a person with two Macs knows which one stopped. */
  machine?: string
}

/** Why a wake did not happen, or that it did. Same meanings as the Worker's. */
export type WakeOutcome =
  | { ok: true }
  | { ok: false; reason: 'dead'; detail: string }
  | { ok: false; reason: 'refused'; detail: string }
  | { ok: false; reason: 'unconfigured'; detail: string }
  | { ok: false; reason: 'unreachable'; detail: string }

/** One HTTP/2 POST to Apple; injectable so a test needs no network. */
export type ApnsPost = (host: string, path: string, headers: Record<string, string>, body: string) => Promise<{ status: number; body: string }>

/**
 * Read APNs settings from the environment.
 * @param env - usually `process.env`.
 * @param readFile - reads `ROWEL_APNS_KEY_FILE`.
 * @returns the config, `undefined` when none is set.
 * @throws when some but not all are set — a deployment someone meant to finish.
 */
export function apnsFromEnv(env: Record<string, string | undefined>, readFile: (path: string) => string): ApnsConfig | undefined {
  const keyFile = env['ROWEL_APNS_KEY_FILE']
  const key = env['ROWEL_APNS_KEY'] ?? (keyFile ? readFile(keyFile) : undefined)
  const keyId = env['ROWEL_APNS_KEY_ID']
  const teamId = env['ROWEL_APNS_TEAM_ID']
  const topic = env['ROWEL_APNS_TOPIC']
  if (!key && !keyId && !teamId && !topic) return undefined
  if (!key || !keyId || !teamId || !topic) {
    throw new Error('APNs is half-configured: set ROWEL_APNS_KEY (or ROWEL_APNS_KEY_FILE), ROWEL_APNS_KEY_ID, ROWEL_APNS_TEAM_ID and ROWEL_APNS_TOPIC, or none of them')
  }
  return { key, keyId, teamId, topic }
}

/** Sends content-free pushes with one set of credentials. */
export class Apns {
  private cached: { value: string; mintedAt: number } | undefined
  private privateKey: KeyObject | undefined

  /**
   * @param config - APNs credentials.
   * @param post - the transport; HTTP/2 to Apple unless a test supplies one.
   */
  constructor(private readonly config: ApnsConfig, private readonly post: ApnsPost = http2Post) {}

  /**
   * Send one content-free push.
   * @param target - who to ring.
   * @param now - current epoch milliseconds.
   * @returns whether APNs accepted it, and why not when it did not.
   */
  async wake(target: WakeTarget, now: number = Date.now()): Promise<WakeOutcome> {
    if (!/^[0-9a-f]{64,200}$/u.test(target.token)) return { ok: false, reason: 'dead', detail: 'malformed token' }
    let jwt: string
    try {
      jwt = this.providerToken(now)
    } catch (error) {
      return { ok: false, reason: 'unconfigured', detail: `APNs key will not load: ${describe(error)}` }
    }
    const body = JSON.stringify({
      aps: {
        alert: {
          title: 'Rowel',
          body: target.machine === undefined ? ALERT_BODY : `${ALERT_BODY} · ${target.machine}`,
        },
        sound: 'default',
        'interruption-level': 'time-sensitive',
      },
    })
    const headers = {
      authorization: `bearer ${jwt}`,
      'apns-topic': this.config.topic,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': String(Math.floor(now / 1000) + 300),
    }

    let last: Extract<WakeOutcome, { ok: false }> = { ok: false, reason: 'unreachable', detail: 'no host was tried' }
    let productionRefusedToken = false
    for (const host of HOSTS) {
      const isProduction = host === HOSTS[0]
      let response: { status: number; body: string }
      try {
        response = await this.post(host, `/3/device/${target.token}`, headers, body)
      } catch (error) {
        last = { ok: false, reason: 'unreachable', detail: describe(error) }
        continue
      }
      if (response.status === 200) return { ok: true }
      const outcome = classify(response.status, response.body)
      const badToken = outcome.reason === 'dead' && outcome.detail.includes('BadDeviceToken')
      if (isProduction && badToken) {
        productionRefusedToken = true
        last = outcome
        continue
      }
      if (badToken && !productionRefusedToken) {
        return { ok: false, reason: 'refused', detail: `${outcome.detail} (production was never reached)` }
      }
      return outcome
    }
    return last
  }

  private providerToken(now: number): string {
    if (this.cached !== undefined && now - this.cached.mintedAt < JWT_LIFETIME_MS) return this.cached.value
    this.privateKey ??= createPrivateKey(this.config.key)
    const header = base64url(JSON.stringify({ alg: 'ES256', kid: this.config.keyId }))
    const claims = base64url(JSON.stringify({ iss: this.config.teamId, iat: Math.floor(now / 1000) }))
    const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key: this.privateKey, dsaEncoding: 'ieee-p1363' })
    const value = `${header}.${claims}.${base64url(signature)}`
    this.cached = { value, mintedAt: now }
    return value
  }
}

/**
 * Decide what an APNs refusal means for the token.
 * @param status - the HTTP status.
 * @param payload - the response body, which carries Apple's `reason`.
 * @returns a `dead` outcome only when Apple says the device is gone.
 */
export function classify(status: number, payload: string): Extract<WakeOutcome, { ok: false }> {
  let reason = ''
  try {
    reason = String((JSON.parse(payload) as { reason?: unknown }).reason ?? '')
  } catch {
    // Not Apple's JSON: a proxy or an outage page, not a verdict on the device.
  }
  const detail = `${String(status)} ${reason || payload}`.trim()
  if (status === 410 || reason === 'Unregistered' || reason === 'BadDeviceToken') {
    return { ok: false, reason: 'dead', detail }
  }
  return { ok: false, reason: 'refused', detail }
}

/** One request over a short-lived HTTP/2 session. Wakes are rare and rate-limited. */
function http2Post(host: string, path: string, headers: Record<string, string>, body: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const session = connect(host)
    const done = (error?: Error, result?: { status: number; body: string }) => {
      session.close()
      if (error !== undefined) reject(error)
      else if (result !== undefined) resolve(result)
    }
    session.on('error', done)
    session.setTimeout(REQUEST_TIMEOUT_MS, () => { session.destroy(new Error('APNs did not answer in time')) })
    const request = session.request({ ':method': 'POST', ':path': path, ...headers, 'content-type': 'application/json' })
    let status = 0
    const chunks: Buffer[] = []
    request.on('response', (response) => { status = Number(response[':status'] ?? 0) })
    request.on('data', (chunk: Buffer) => { chunks.push(chunk) })
    request.on('end', () => { done(undefined, { status, body: Buffer.concat(chunks).toString('utf8') }) })
    request.on('error', done)
    request.end(body)
  })
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
