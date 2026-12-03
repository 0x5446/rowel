/**
 * Push from the Node Relay, against a fake Apple: what each answer means for
 * the token, and that the provider token is a valid ES256 JWT.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { generateKeyPairSync, verify } from 'node:crypto'
import { Apns, apnsFromEnv } from '@rowel/relay'

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const CONFIG = { key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), keyId: 'KEY1234567', teamId: 'TEAM123456', topic: 'ai.novabox.rowel' }
const TOKEN = 'ab'.repeat(32)

/** A fake Apple that answers each host from a table and records the calls. */
function apple(answers) {
  const calls = []
  const post = async (host, path, headers, body) => {
    calls.push({ host, path, headers, body: JSON.parse(body) })
    const answer = answers[host.includes('sandbox') ? 'sandbox' : 'production']
    if (answer instanceof Error) throw answer
    return answer
  }
  return { post, calls }
}

const ok = { status: 200, body: '' }
const bad = { status: 400, body: JSON.stringify({ reason: 'BadDeviceToken' }) }

test('settings come all together or not at all', () => {
  assert.equal(apnsFromEnv({}, () => ''), undefined)
  assert.throws(() => apnsFromEnv({ ROWEL_APNS_KEY_ID: 'x' }, () => ''), /half-configured/u)
  const config = apnsFromEnv({ ROWEL_APNS_KEY_FILE: '/k.p8', ROWEL_APNS_KEY_ID: 'K', ROWEL_APNS_TEAM_ID: 'T', ROWEL_APNS_TOPIC: 'b' }, path => `read ${path}`)
  assert.deepEqual(config, { key: 'read /k.p8', keyId: 'K', teamId: 'T', topic: 'b' })
})

test('a push says one fixed sentence and the machine name, signed with an ES256 token', async () => {
  const fake = apple({ production: ok })
  assert.deepEqual(await new Apns(CONFIG, fake.post).wake({ token: TOKEN, machine: 'Pocket Mac' }), { ok: true })
  assert.equal(fake.calls.length, 1, 'production answered, so sandbox is never asked')
  const [{ host, path, headers, body }] = fake.calls
  assert.equal(host, 'https://api.push.apple.com')
  assert.equal(path, `/3/device/${TOKEN}`)
  assert.equal(headers['apns-topic'], 'ai.novabox.rowel')
  assert.deepEqual(body.aps.alert, { title: 'Rowel', body: 'Your agent is waiting on you. · Pocket Mac' })
  const [header, claims, signature] = headers.authorization.replace(/^bearer /u, '').split('.')
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url').toString()), { alg: 'ES256', kid: 'KEY1234567' })
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url').toString()).iss, 'TEAM123456')
  assert.ok(verify('sha256', Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')),
    'APNs would refuse a token whose signature does not verify')
})

test('the provider token is reused, not minted per push', async () => {
  const fake = apple({ production: ok })
  const apns = new Apns(CONFIG, fake.post)
  await apns.wake({ token: TOKEN }, 1_000_000)
  await apns.wake({ token: TOKEN }, 1_000_000 + 30 * 60 * 1000)
  await apns.wake({ token: TOKEN }, 1_000_000 + 41 * 60 * 1000)
  const tokens = fake.calls.map(call => call.headers.authorization)
  assert.equal(tokens[0], tokens[1], 'Apple rejects a provider that mints more than once per twenty minutes')
  assert.notEqual(tokens[1], tokens[2], 'and expires them at sixty')
})

test('only Apple agreeing on both hosts, or a 410, makes a token dead', async () => {
  const wake = (answers) => new Apns(CONFIG, apple(answers).post).wake({ token: TOKEN })
  assert.deepEqual(await wake({ production: bad, sandbox: ok }), { ok: true }, 'a development token lives on sandbox')
  assert.equal((await wake({ production: bad, sandbox: bad })).reason, 'dead')
  assert.equal((await wake({ production: { status: 410, body: '{"reason":"Unregistered"}' } })).reason, 'dead')
  const blip = await wake({ production: new Error('ECONNRESET'), sandbox: bad })
  assert.equal(blip.reason, 'refused', 'sandbox refusing a token production never saw proves nothing')
  assert.equal((await wake({ production: { status: 429, body: '{"reason":"TooManyRequests"}' } })).reason, 'refused')
  assert.equal((await wake({ production: new Error('down'), sandbox: new Error('down') })).reason, 'unreachable')
  assert.equal((await new Apns(CONFIG, apple({}).post).wake({ token: 'not-a-token' })).reason, 'dead')
})
