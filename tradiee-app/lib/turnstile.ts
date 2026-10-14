// Cloudflare Turnstile verification for the trial signup (lib/signup-guard.ts has the
// 2026-09-30 bot-signup background). The site key is public; the secret lives only in
// the server env as TURNSTILE_SECRET and never reaches the browser.
//
// Env:
//   TURNSTILE_SECRET     — widget secret (Vercel env, all environments)
//   TURNSTILE_HOSTNAMES  — comma-separated allowed frontend hosts, e.g. "app.industryforms.app"
//                          (never localhost in production)
//   NEXT_PUBLIC_TURNSTILE_SITE_KEY — optional override of the site key (local dev uses
//                          Cloudflare's always-pass test key pair)

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export type TurnstileResult = { ok: true } | { ok: false; reason: string }

export async function verifyTurnstile(token: unknown, remoteip: string | null, action: string): Promise<TurnstileResult> {
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return { ok: false, reason: 'missing-token' }

  const secret = process.env.TURNSTILE_SECRET
  // Fail closed: an unconfigured secret must not silently turn the check off.
  if (!secret) return { ok: false, reason: 'not-configured' }

  const body = new URLSearchParams({ secret, response: token })
  if (remoteip) body.set('remoteip', remoteip)

  let data: { success?: boolean; action?: string; hostname?: string; 'error-codes'?: string[] }
  try {
    const res = await fetch(SITEVERIFY, { method: 'POST', body, signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return { ok: false, reason: `siteverify-http-${res.status}` }
    data = await res.json()
  } catch {
    return { ok: false, reason: 'siteverify-unreachable' }
  }

  if (data.success !== true) return { ok: false, reason: (data['error-codes'] ?? ['failed']).join(',') }
  if (data.action !== action) return { ok: false, reason: `action-mismatch:${data.action}` }

  const allowed = (process.env.TURNSTILE_HOSTNAMES ?? '').split(',').map(h => h.trim().toLowerCase()).filter(Boolean)
  if (allowed.length === 0) {
    // Production must name its hosts; local dev with the test keys gets a pass.
    if (process.env.NODE_ENV === 'production') return { ok: false, reason: 'hostnames-not-configured' }
  } else if (!data.hostname || !allowed.includes(data.hostname.toLowerCase())) {
    return { ok: false, reason: `hostname-mismatch:${data.hostname}` }
  }
  return { ok: true }
}
