import { useEffect } from 'react'
import { Linking } from 'react-native'
import { router } from 'expo-router'

// Signup happens on the web (2026-12-06): the signup API now requires a Cloudflare
// Turnstile token, which this app can't produce without a native WebView. The web
// form at /signup has the widget. After signing up there, users come back and sign in.
// ponytail: hand-off to the web form; add an in-app Turnstile WebView if the extra
// step costs signups.
export const SIGNUP_URL = `${(process.env.EXPO_PUBLIC_API_URL ?? 'https://app.industryforms.app').replace(/\/$/, '')}/signup`

// Kept as a route so old links/deep links to /signup still land somewhere sensible.
export default function SignupRoute() {
  useEffect(() => {
    Linking.openURL(SIGNUP_URL).catch(() => {})
    router.replace('/login')
  }, [])
  return null
}
