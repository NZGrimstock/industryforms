'use client'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Wrench, Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/browser'
import { AddressAutocomplete } from '@/components/ui/address-autocomplete'
import { isPasswordValid, PASSWORD_POLICY_MESSAGE } from '@/lib/password'
import { MobileAppNudge } from '@/components/mobile-app-nudge'
import { TURNSTILE_SITE_KEY, SIGNUP_ACTION } from '@/lib/turnstile-public'

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global { interface Window { turnstile?: TurnstileApi } }
const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export default function SignupPage() {
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyAddress, setCompanyAddress] = useState('')
  const [tradeType, setTradeType] = useState('')
  const [country, setCountry] = useState('NZ')
  const [agreed, setAgreed] = useState(false)
  // Honeypot — hidden from people, bots fill it. See lib/signup-guard.ts.
  const [website, setWebsite] = useState('')
  // Cloudflare Turnstile — rendered explicitly so the single-use token can be reset after a failed submit.
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileEl = useRef<HTMLDivElement>(null)
  const turnstileId = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    function mount() {
      if (cancelled || !turnstileEl.current || !window.turnstile || turnstileId.current) return
      turnstileId.current = window.turnstile.render(turnstileEl.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: SIGNUP_ACTION,
        callback: (t: string) => setTurnstileToken(t),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      })
    }
    if (window.turnstile) mount()
    else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`)
      if (!script) {
        script = document.createElement('script')
        script.src = TURNSTILE_SRC
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', mount)
    }
    return () => {
      cancelled = true
      if (turnstileId.current && window.turnstile) window.turnstile.remove(turnstileId.current)
      turnstileId.current = null
    }
  }, [])

  function resetTurnstile() {
    setTurnstileToken('')
    if (turnstileId.current && window.turnstile) window.turnstile.reset(turnstileId.current)
  }
  const [referralCode, setReferralCode] = useState('')

  // Prefill from the marketing site's hero email capture form (?email=), or
  // a friend's referral link (?ref=). referralCode stays editable — someone
  // might get the code verbally rather than via a link.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const prefill = params.get('email')
    if (prefill) setEmail(prefill)
    const ref = params.get('ref')
    if (ref) setReferralCode(ref)
  }, [])

  const TRADE_TYPES = [
    'Builder / General contractor',
    'Electrician',
    'Plumber',
    'Drainlayer',
    'Gasfitter',
    'Roofer',
    'Painter & decorator',
    'Tiler',
    'Flooring installer',
    'Landscaper / Gardener',
    'HVAC / Refrigeration',
    'Fencer',
    'Concreter',
    'Plasterer',
    'Cabinet maker / Joiner',
    'Pool & spa technician',
    'Fire protection',
    'Solar / Renewable energy',
    'Security / Alarm systems',
    'Cleaning services',
    'Automotive',
    'Engineer',
    'Other trades',
  ]

  async function handleSubmit() {
    if (!fullName || !email || !password || !companyName || !phone || !tradeType) {
      setError('Please fill in all required fields, including phone number and trade.')
      return
    }
    if (!agreed) {
      setError('Please accept the Terms of Service to continue.')
      return
    }
    if (!isPasswordValid(password)) {
      setError(PASSWORD_POLICY_MESSAGE)
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password, companyName, companyAddress, tradeType, country, phone, acceptedTerms: agreed, referralCode: referralCode.trim() || undefined, website, turnstileToken }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Signup failed')

      const supabase = createClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) throw new Error(signInError.message)
      window.location.href = '/dashboard'
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Signup failed')
      setLoading(false)
      resetTurnstile() // tokens are single-use
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center">
            <Wrench className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900">IndustryForms</span>
        </div>
        <MobileAppNudge />
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-lg font-semibold text-gray-900 mb-1">Create your account</h1>
          <p className="text-sm text-gray-500 mb-6">Free 28-day trial, no credit card required.</p>

          <form className="space-y-4" onSubmit={e => { e.preventDefault(); void handleSubmit() }}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your name *</label>
              <input className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full name" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Work email *</label>
              <input className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@company.com" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
              <div className="relative">
                <input className="w-full rounded-lg border border-gray-300 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="8+ chars, upper, lower & number" />
                <button type="button" onClick={() => setShowPassword(v => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business name *</label>
              <input className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Your company name" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone number *</label>
              <input className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+64 21 123 4567" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business address</label>
              <AddressAutocomplete value={companyAddress} onChange={setCompanyAddress} placeholder="Start typing your address…" country={country} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Trade / industry *</label>
              <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                value={tradeType} onChange={e => setTradeType(e.target.value)} required>
                <option value="">Select your trade…</option>
                {TRADE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
              <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                value={country} onChange={e => setCountry(e.target.value)}>
                <option value="NZ">New Zealand</option>
                <option value="AU">Australia</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Referral code <span className="font-normal text-gray-400">(optional)</span></label>
              <input className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                value={referralCode} onChange={e => setReferralCode(e.target.value)} placeholder="Got a code from a friend?" />
            </div>

            <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
              <label>Website <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
            </div>

            <label className="flex items-start gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={agreed}
                onChange={e => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" target="_blank" className="text-orange-500 hover:text-orange-600 underline">Terms of Service</Link>
                {' '}and{' '}
                <Link href="/privacy" target="_blank" className="text-orange-500 hover:text-orange-600 underline">Privacy Policy</Link>.
              </span>
            </label>

            {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}

            <div ref={turnstileEl} className="flex min-h-[65px] justify-center" />

            <button
              type="submit"
              disabled={loading || !agreed || !turnstileToken}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-semibold rounded-lg py-2.5 text-sm transition-colors"
            >
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>
        <p className="text-center text-sm text-gray-500 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-orange-500 hover:text-orange-600 font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
