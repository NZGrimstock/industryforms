// Browser-safe Turnstile constants (the secret lives only in lib/turnstile.ts's server env).
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '0x4AAAAAAGhlS4hKXJmMEmET'
export const SIGNUP_ACTION = 'signup'
