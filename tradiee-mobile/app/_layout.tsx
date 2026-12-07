// Register background location task at module scope (required by expo-task-manager)
import '@/lib/location/tracking'
import { useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'
import { Stack, router } from 'expo-router'
import { PowerSyncContext } from '@powersync/react'
import type { PowerSyncDatabase } from '@powersync/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { StatusBar } from 'expo-status-bar'
import * as Notifications from 'expo-notifications'
import * as Linking from 'expo-linking'
import { StripeTerminalProvider, useStripeTerminal } from '@stripe/stripe-terminal-react-native'
import { getDb } from '@/lib/powersync/database'
import { SupabaseConnector } from '@/lib/powersync/connector'
import { supabase } from '@/lib/supabase'
import { ProfileProvider } from '@/lib/profile-context'
import { fetchConnectionToken, TAP_TO_PAY_ENABLED } from '@/lib/tap-to-pay'
import { sendSms } from '@/lib/notify'
import type { Session } from '@supabase/supabase-js'

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

// Lock-screen actions on an inbox push (Mobile Overhaul brief §7). "Reply"
// sends without opening the app; "Call"/"Quote" bring the app forward to the
// right screen — see the response listener below for handling.
async function registerNotificationCategories() {
  await Notifications.setNotificationCategoryAsync('inbox_message', [
    {
      identifier: 'reply',
      buttonTitle: 'Reply',
      textInput: { submitButtonTitle: 'Send', placeholder: 'Type a reply…' },
      options: { opensAppToForeground: false },
    },
    { identifier: 'quote', buttonTitle: 'Quote', options: { opensAppToForeground: true } },
    { identifier: 'call', buttonTitle: 'Call', options: { opensAppToForeground: true } },
  ])
}

async function registerPushToken(userId: string) {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync()
    let finalStatus = existing
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync()
      finalStatus = status
    }
    if (finalStatus !== 'granted') return

    const token = (await Notifications.getExpoPushTokenAsync()).data
    await supabase.from('profiles').update({ expo_push_token: token }).eq('id', userId)
  } catch (e) {
    console.warn('[push]', e)
  }
}

async function terminalTokenProvider() {
  if (!API_BASE) throw new Error('Missing EXPO_PUBLIC_API_URL for Stripe Terminal.')
  return fetchConnectionToken(API_BASE)
}

function StripeTerminalInitializer({ enabled }: { enabled: boolean }) {
  const { initialize, isInitialized } = useStripeTerminal()

  useEffect(() => {
    // Stripe Terminal ruled out by bisection (2026-08-24) — same crash with
    // this disabled, so reverted to normal behavior.
    if (!enabled) return
    if (isInitialized) return
    initialize().catch(error => console.warn('[tap-to-pay:init]', error))
  }, [enabled, initialize, isInitialized])

  return null
}

export default function RootLayout() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [db, setDb] = useState<PowerSyncDatabase | null>(null)
  const notificationListener = useRef<Notifications.EventSubscription | null>(null)
  const responseListener = useRef<Notifications.EventSubscription | null>(null)

  // Deferred past first paint — see lib/powersync/database.ts for why this
  // can't be a top-level module import on iOS devices.
  useEffect(() => {
    setDb(getDb())
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (!session) {
        // Wipe the offline replica, not just the connection. `tradelogix.db` is
        // an unencrypted SQLite file (enableSQLCipher: false) holding the whole
        // synced dataset — customers, site addresses and access notes, price
        // lists, timesheets with pay rates, invoices. db.disconnect() alone
        // leaves every row of it on disk after sign-out, so the next person to
        // hold the phone (resale, a shared work handset, a subcontractor
        // handing the device back) can still read the previous account's data,
        // and a second user signing in inherits rows their own sync rules would
        // never have sent them. Handled here rather than in the sign-out button
        // so it also covers a revoked or expired session.
        getDb().disconnectAndClear().catch(console.error)
        router.replace('/login')
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  function handleDeepLink(url: string) {
    const { path } = Linking.parse(url)
    if (path?.startsWith('invite/')) {
      const token = path.replace('invite/', '')
      router.push(`/invite/${token}`)
    }
  }

  useEffect(() => {
    if (!session) return
    const connector = new SupabaseConnector()
    getDb().connect(connector).catch(console.error)

    // Register push token
    if (Platform.OS !== 'web') {
      registerPushToken(session.user.id)
      registerNotificationCategories()
    }

    // Handle notification taps and category actions — navigate to the
    // relevant screen, or (Reply) send without opening the app.
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data as any
      const actionId = response.actionIdentifier

      if (data?.screen === 'job' && data?.jobId) router.push(`/jobs/${data.jobId}`)
      if (data?.screen === 'invite' && data?.token) router.push(`/invite/${data.token}`)
      if (data?.screen === 'pay-now') router.push('/pay-now')

      if (data?.screen === 'thread' && data?.key) {
        const userText = (response as any).userText as string | undefined
        if (actionId === 'reply' && userText?.trim() && String(data.key).startsWith('sms:')) {
          const customerId = String(data.key).slice('sms:'.length)
          sendSms(customerId, userText.trim()).catch(e => console.warn('[push:reply]', e))
          return
        }
        if (actionId === 'call' && data.phone) {
          Linking.openURL(`tel:${String(data.phone).replace(/[^+\d]/g, '')}`)
          return
        }
        // Default tap, and 'quote' action — open the thread itself.
        router.push(`/messages/${encodeURIComponent(String(data.key))}`)
      }
    })

    // Handle deep links (industryforms://invite/[token])
    Linking.getInitialURL().then(url => {
      if (url) handleDeepLink(url)
    })
    const linkingSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url))

    return () => {
      getDb().disconnect().catch(console.error)
      responseListener.current?.remove()
      linkingSub.remove()
    }
  }, [session])

  if (session === undefined || !db) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ProfileProvider session={session}>
      <StripeTerminalProvider tokenProvider={terminalTokenProvider} logLevel="none">
        <PowerSyncContext.Provider value={db}>
          {/* Codex build audit marker (2026-07-07): Stripe Terminal provider/init wiring. */}
          <StripeTerminalInitializer enabled={!!session && TAP_TO_PAY_ENABLED} />
          <StatusBar style="dark" />
          {/* minimal: iOS otherwise labels the back button with the route group name "(tabs)" */}
          <Stack screenOptions={{ headerShown: false, headerBackButtonDisplayMode: 'minimal' }}>
            <Stack.Screen name="login" />
            <Stack.Screen name="signup" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="jobs/[id]" options={{ headerShown: true, title: 'Job', headerTintColor: '#f97316' }} />
            <Stack.Screen name="quotes/[id]" options={{ headerShown: true, title: 'Quote', headerTintColor: '#f97316' }} />
            <Stack.Screen name="invoices/[id]" options={{ headerShown: true, title: 'Invoice', headerTintColor: '#f97316' }} />
            <Stack.Screen name="customers/[id]" options={{ headerShown: true, title: 'Customer', headerTintColor: '#f97316' }} />
            <Stack.Screen name="customers/index" options={{ headerShown: true, title: 'Customers', headerTintColor: '#f97316' }} />
            <Stack.Screen name="customers/new" options={{ headerShown: true, title: 'New Customer', headerTintColor: '#f97316' }} />
            <Stack.Screen name="projects/index" options={{ headerShown: true, title: 'Projects', headerTintColor: '#f97316' }} />
            <Stack.Screen name="invoices/index" options={{ headerShown: true, title: 'Invoices', headerTintColor: '#f97316' }} />
            <Stack.Screen name="timesheets" options={{ headerShown: true, title: 'Time Logs', headerTintColor: '#f97316' }} />
            <Stack.Screen name="job-map" options={{ headerShown: true, title: 'Job Map', headerTintColor: '#f97316' }} />
            <Stack.Screen name="invitations" options={{ headerShown: true, title: 'Invitations', headerTintColor: '#f97316' }} />
            <Stack.Screen name="invite/[token]" options={{ headerShown: true, title: 'Job Invitation', headerTintColor: '#f97316' }} />
            <Stack.Screen name="pay-now" options={{ headerShown: true, title: 'Pay Now', headerTintColor: '#f97316' }} />
            <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Notifications', headerTintColor: '#f97316' }} />
            <Stack.Screen name="messages/[key]" options={{ headerShown: true, title: 'Thread', headerTintColor: '#f97316' }} />
            <Stack.Screen name="on-my-way" options={{ headerShown: true, title: 'On my way', headerTintColor: '#f97316' }} />
            <Stack.Screen name="profile" options={{ headerShown: true, title: 'Profile', headerTintColor: '#f97316' }} />
            <Stack.Screen name="jobs/new" options={{ headerShown: true, title: 'New Job', headerTintColor: '#f97316' }} />
            <Stack.Screen name="quotes/new" options={{ headerShown: true, title: 'New Quote', headerTintColor: '#f97316' }} />
          </Stack>
        </PowerSyncContext.Provider>
      </StripeTerminalProvider>
      </ProfileProvider>
    </GestureHandlerRootView>
  )
}
