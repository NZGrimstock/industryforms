// Turnstile siteverify handling. Run from tradiee-app/:  node scripts/check-turnstile.mjs
// Mocks fetch — no network, no real secret.
import assert from 'node:assert/strict'
import { verifyTurnstile } from '../lib/turnstile.ts'

let reply = {}; let lastBody = null; let status = 200
globalThis.fetch = async (_url, init) => { lastBody = init.body; if (status === 'throw') throw new Error('down'); return { ok: status === 200, status, json: async () => reply } }
const ok = { success: true, action: 'signup', hostname: 'app.industryforms.app' }

delete process.env.TURNSTILE_SECRET
assert.deepEqual(await verifyTurnstile('tok', null, 'signup'), { ok: false, reason: 'not-configured' }, 'fails closed without secret')

process.env.TURNSTILE_SECRET = 'test-secret'
process.env.TURNSTILE_HOSTNAMES = 'app.industryforms.app'
for (const bad of [undefined, null, '', 42, 'x'.repeat(2049)]) assert.equal((await verifyTurnstile(bad, null, 'signup')).ok, false, `rejects token ${String(bad).slice(0, 10)}`)

reply = ok; assert.deepEqual(await verifyTurnstile('tok', '1.2.3.4', 'signup'), { ok: true })
assert.equal(lastBody.get('remoteip'), '1.2.3.4'); assert.equal(lastBody.get('response'), 'tok')
reply = { ...ok, success: false, 'error-codes': ['timeout-or-duplicate'] }; assert.equal((await verifyTurnstile('tok', null, 'signup')).reason, 'timeout-or-duplicate', 'replayed token rejected')
reply = { ...ok, action: 'login' }; assert.equal((await verifyTurnstile('tok', null, 'signup')).ok, false, 'action must match')
reply = { ...ok, hostname: 'evil.example' }; assert.equal((await verifyTurnstile('tok', null, 'signup')).ok, false, 'hostname must be allowed')
reply = ok; status = 500; assert.equal((await verifyTurnstile('tok', null, 'signup')).ok, false, 'siteverify HTTP error rejects')
status = 'throw'; assert.equal((await verifyTurnstile('tok', null, 'signup')).ok, false, 'network error rejects')
status = 200

delete process.env.TURNSTILE_HOSTNAMES
process.env.NODE_ENV = 'production'; assert.equal((await verifyTurnstile('tok', null, 'signup')).reason, 'hostnames-not-configured')
process.env.NODE_ENV = 'development'; assert.equal((await verifyTurnstile('tok', null, 'signup')).ok, true, 'dev without hostnames passes (test keys)')

console.log('check-turnstile: all assertions passed')
