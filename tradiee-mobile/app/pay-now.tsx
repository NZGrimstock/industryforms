import { useState, useEffect, useCallback, useRef } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl, Platform, Share,
} from 'react-native'
import { Stack, useLocalSearchParams, router, Redirect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/lib/icons'
import { requestNeededAndroidPermissions, useStripeTerminal, type Reader } from '@stripe/stripe-terminal-react-native'
import { supabase } from '@/lib/supabase'
import { fetchTerminalPaymentIntent, fetchTerminalLocationId, fetchConnectionToken, TAP_TO_PAY_ENABLED } from '@/lib/tap-to-pay'

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')

type InvoiceSummary = {
  id: string
  invoice_number: string
  customer_name: string | null
  job_title: string | null
  total: number
  amount_paid: number
  outstanding: number
  status: string
}

type PayStage =
  | 'select'       // browsing invoices
  | 'confirm'      // invoice selected, show amount + Start button
  | 'connecting'   // easyConnect in progress
  | 'collecting'   // collectPaymentMethod — SDK shows native tap UI
  | 'confirming'   // confirmPaymentIntent
  | 'success'
  | 'error'

function fmt(amount: number) {
  return '$' + (amount ?? 0).toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function messageFromError(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object') {
    const maybe = error as { message?: string; code?: string }
    if (maybe.message && maybe.code) return `${maybe.code}: ${maybe.message}`
    if (maybe.message) return maybe.message
  }
  return 'Something went wrong while collecting the payment.'
}

// Apple Tap to Pay review requirement 1.4: on iOS < 17.6, Apple's native
// PaymentCardReaderError.osVersionNotSupported must be met with a message
// telling the merchant to update iOS. The JS layer of
// @stripe/stripe-terminal-react-native has no matching ErrorCode to catch
// (it's a native ProximityReader error Stripe doesn't translate 1:1), so
// this checks Platform.Version proactively before ever touching the reader
// — more robust than hoping a specific error string round-trips intact.
function iosVersionSupportsTapToPay(): boolean {
  if (Platform.OS !== 'ios') return true
  const [major, minor] = String(Platform.Version).split('.').map(n => parseInt(n, 10) || 0)
  return major > 17 || (major === 17 && minor >= 6)
}

// Apple Tap to Pay review requirement 5.9: the outcome must be clearly
// stated as approved, declined, or timed out — not a raw SDK error string.
// The technical message is still shown underneath in smaller text, useful
// for support calls, but it's secondary to the plain-language headline.
type ErrorInfo = { title: string; message: string; detail: string }
const DECLINE_CODES = new Set(['DECLINED_BY_STRIPE_API', 'DECLINED_BY_READER'])
const TIMEOUT_CODES = new Set([
  'CARD_READ_TIMED_OUT', 'REQUEST_TIMED_OUT', 'USB_DISCOVERY_TIMED_OUT',
  'BLUETOOTH_SCAN_TIMED_OUT', 'COLLECT_INPUTS_TIMED_OUT',
])
function classifyError(error: unknown): ErrorInfo {
  const detail = messageFromError(error)
  const code = error && typeof error === 'object' ? (error as { code?: string }).code : undefined

  if (Platform.OS === 'ios' && !iosVersionSupportsTapToPay()) {
    return {
      title: 'iOS Update Needed',
      message: 'Tap to Pay needs iOS 17.6 or later on this iPhone. Update iOS in Settings, then try again.',
      detail: '',
    }
  }
  if (code === 'CANCELED') {
    return { title: 'Payment Cancelled', message: 'The payment was cancelled before it completed.', detail }
  }
  if (code && DECLINE_CODES.has(code)) {
    return { title: 'Payment Declined', message: 'The card was declined. Ask the customer to try a different card or payment method.', detail }
  }
  if (code && TIMEOUT_CODES.has(code)) {
    return { title: 'Payment Timed Out', message: 'The payment took too long and was cancelled. Please try again.', detail }
  }
  return { title: 'Payment Failed', message: "The payment couldn't be completed. Please try again.", detail }
}

const STATUS_COLOR: Record<string, string> = {
  draft:          '#6b7280',
  sent:           '#3b82f6',
  partially_paid: '#f97316',
  overdue:        '#ef4444',
}

// iOS has no Tap to Pay for now (see TAP_TO_PAY_ENABLED) — bounce any deep
// link or push notification that lands here. Wrapper so the inner screen's
// hooks (including useStripeTerminal) never run on iOS.
export default function PayNowRoute() {
  if (!TAP_TO_PAY_ENABLED) return <Redirect href="/(tabs)/home" />
  return <PayNowScreen />
}

function PayNowScreen() {
  const { invoiceId: preselectedId } = useLocalSearchParams<{ invoiceId?: string }>()
  const discoveredReaders = useRef<Reader.Type[]>([])

  const [invoices, setInvoices] = useState<InvoiceSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [selected, setSelected] = useState<InvoiceSummary | null>(null)
  const [stage, setStage] = useState<PayStage>(preselectedId ? 'confirm' : 'select')
  const [errorInfo, setErrorInfo] = useState<ErrorInfo | null>(null)
  const [role, setRole] = useState<string | null>(null)
  // Apple Tap to Pay review requirement 3.9.1: show configuration progress
  // (0-100) while the reader is preparing, instead of a bare spinner.
  const [configProgress, setConfigProgress] = useState<number | null>(null)
  const {
    initialize,
    isInitialized,
    discoverReaders,
    cancelDiscovering,
    connectReader,
    connectedReader,
    retrievePaymentIntent,
    collectPaymentMethod,
    confirmPaymentIntent,
    cancelCollectPaymentMethod,
  } = useStripeTerminal({
    onUpdateDiscoveredReaders: readers => {
      discoveredReaders.current = readers
    },
    onDidReportReaderSoftwareUpdateProgress: progress => {
      setConfigProgress(Math.round(parseFloat(progress) * 100))
    },
  })

  const fetchInvoices = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: prof } = await supabase.from('profiles').select('company_id, role').eq('id', user.id).single()
    if (!prof) return
    setRole(prof.role ?? null)

    // If navigating from a specific invoice, fetch it directly (bypasses status filter)
    if (preselectedId) {
      const { data: inv } = await supabase
        .from('invoices')
        .select('id, invoice_number, status, total, amount_paid, customers(name), jobs(title)')
        .eq('id', preselectedId)
        .eq('company_id', prof.company_id)
        .single()
      if (inv) {
        const total = Number(inv.total)
        const paid = Number(inv.amount_paid)
        const cust = (Array.isArray(inv.customers) ? inv.customers[0] : inv.customers) as { name: string } | null
        const job  = (Array.isArray(inv.jobs) ? inv.jobs[0] : inv.jobs) as { title: string } | null
        const row: InvoiceSummary = {
          id: inv.id,
          invoice_number: inv.invoice_number,
          customer_name: cust?.name ?? null,
          job_title: job?.title ?? null,
          total,
          amount_paid: paid,
          outstanding: total - paid,
          status: inv.status,
        }
        setSelected(row)
        setInvoices([row])
        return
      }
    }

    const { data } = await supabase
      .from('invoices')
      .select('id, invoice_number, status, total, amount_paid, customers(name), jobs(title)')
      .eq('company_id', prof.company_id)
      .not('status', 'eq', 'paid')
      .order('created_at', { ascending: false })
      .limit(100)

    const rows: InvoiceSummary[] = (data ?? [])
      .map(i => {
        const total = Number(i.total)
        const paid = Number(i.amount_paid)
        const cust = (Array.isArray(i.customers) ? i.customers[0] : i.customers) as { name: string } | null
        const job  = (Array.isArray(i.jobs) ? i.jobs[0] : i.jobs) as { title: string } | null
        return {
          id: i.id,
          invoice_number: i.invoice_number,
          customer_name: cust?.name ?? null,
          job_title: job?.title ?? null,
          total,
          amount_paid: paid,
          outstanding: total - paid,
          status: i.status,
        }
      })
      .filter(r => r.outstanding > 0)
    setInvoices(rows)
  }, [preselectedId])

  useEffect(() => {
    fetchInvoices().finally(() => setLoading(false))
  }, [fetchInvoices])

  async function onRefresh() { setRefreshing(true); await fetchInvoices(); setRefreshing(false) }

  function selectInvoice(inv: InvoiceSummary) {
    setSelected(inv)
    setStage('confirm')
  }

  async function startPayment() {
    if (!selected) return
    setErrorInfo(null)

    if (!iosVersionSupportsTapToPay()) {
      setErrorInfo(classifyError(null))
      setStage('error')
      return
    }

    try {
      // Codex build audit marker (2026-07-07): real Stripe Terminal Tap to Pay collect-confirm flow.
      if (!API_BASE) throw new Error('Missing EXPO_PUBLIC_API_URL.')

      if (!isInitialized) {
        // Preflight the connection token ourselves first — initialize() also
        // calls the tokenProvider internally, but when that fails the native
        // SDK swallows our error and replaces it with a generic "Couldn't
        // fetch connection token. Please check your tokenProvider method",
        // hiding the actual reason (e.g. Stripe Connect onboarding unfinished).
        await fetchConnectionToken(API_BASE)
        const init = await initialize()
        if (init.error) throw init.error
      }

      if (Platform.OS === 'android') {
        const { error } = await requestNeededAndroidPermissions({
          accessFineLocation: {
            title: 'Location required',
            message: 'Stripe Terminal needs location permission to discover and connect Tap to Pay readers.',
            buttonPositive: 'Allow',
          },
        })
        if (error) throw new Error(Object.values(error).join(', '))
      }

      setStage('connecting')
      setConfigProgress(null)
      if (!connectedReader) {
        // Per-company Terminal Location (Stripe Connect direct charges) — 409s
        // with a clear message if payouts setup isn't finished yet.
        const locationId = await fetchTerminalLocationId(API_BASE)

        discoveredReaders.current = []
        const discovery = await discoverReaders({ discoveryMethod: 'tapToPay' })
        if (discovery.error) throw discovery.error

        const reader = discoveredReaders.current[0]
        if (!reader) throw new Error('No Tap to Pay reader was discovered on this device.')

        // Apple Tap to Pay review requirement 3.8/3.8.1: only an owner/admin may
        // accept the Tap to Pay Terms & Conditions. Staff can still take payments
        // once an admin has enabled it on this iPhone — we just don't let a staff
        // member be the one who triggers the acceptance prompt.
        const isAdminOrOwner = role === 'owner' || role === 'admin'
        const connected = await connectReader({
          discoveryMethod: 'tapToPay',
          reader,
          locationId,
          merchantDisplayName: 'IndustryForms',
          tosAcceptancePermitted: isAdminOrOwner,
          autoReconnectOnUnexpectedDisconnect: true,
        })
        if (connected.error) {
          if (!isAdminOrOwner) {
            throw new Error('Tap to Pay isn’t set up on this iPhone yet. Ask an owner or admin to enable it first.')
          }
          throw connected.error
        }
      }

      const paymentIntent = await fetchTerminalPaymentIntent(API_BASE, selected.id)
      const retrieved = await retrievePaymentIntent(paymentIntent.client_secret)
      if (retrieved.error) {
        // "No such payment_intent" here does NOT mean the PaymentIntent is
        // missing — it was just created successfully. It means the Terminal
        // SDK is looking in a different place than the server wrote to:
        // another connected account, or the other livemode. The SDK's account
        // binding comes from the connection token it was initialized with, and
        // the SDK is initialized once per app process (app/_layout.tsx) and
        // never re-bound — so it can be stale after Connect onboarding
        // finishes, or after signing into a different company without a
        // restart. Naming both sides turns a dead end into a one-look fix.
        const msg = String(retrieved.error.message ?? '')
        if (/no such payment_intent/i.test(msg)) {
          throw new Error(
            `${msg}\n\nCreated on ${paymentIntent.account ?? 'the platform account'} in ` +
            `${paymentIntent.livemode ? 'live' : 'test'} mode, but the Tap to Pay reader ` +
            `session is looking elsewhere. Fully close and reopen the app to re-link it; ` +
            `if that doesn't help, the app and Stripe keys are in different modes.`
          )
        }
        throw retrieved.error
      }
      if (!retrieved.paymentIntent) throw new Error('Stripe did not return a PaymentIntent.')

      setStage('collecting')
      const collected = await collectPaymentMethod({
        paymentIntent: retrieved.paymentIntent,
        skipTipping: true,
        customerCancellation: 'enableIfAvailable',
      })
      if (collected.error) throw collected.error
      if (!collected.paymentIntent) throw new Error('Payment method collection did not return a PaymentIntent.')

      setStage('confirming')
      const confirmed = await confirmPaymentIntent({ paymentIntent: collected.paymentIntent })
      if (confirmed.error) throw confirmed.error

      setStage('success')
    } catch (error) {
      await cancelDiscovering().catch(() => undefined)
      setErrorInfo(classifyError(error))
      setStage('error')
    }
  }

  function reset() {
    setStage(preselectedId ? 'confirm' : 'select')
    setErrorInfo(null)
    setConfigProgress(null)
  }

  async function cancelPayment() {
    await cancelCollectPaymentMethod().catch(() => undefined)
    reset()
  }

  // Apple Tap to Pay review requirement 5.10: must be possible to send a
  // confidential digital receipt (SMS, email, QR, or Activity views). Native
  // Share sheet covers "Activity views" with no new dependency.
  async function shareReceipt() {
    if (!selected) return
    try {
      await Share.share({
        message: `Payment received — Invoice ${selected.invoice_number}\nAmount: ${fmt(selected.outstanding)}\nThank you for your business.`,
      })
    } catch {
      // user canceled the share sheet — nothing to do
    }
  }

  // ─── Success state ───────────────────────────────────────────────
  if (stage === 'success') {
    return (
      <SafeAreaView style={s.container}>
        <Stack.Screen options={{ title: 'Tap to Pay', headerTintColor: '#f97316' }} />
        <View style={s.centred}>
          <View style={s.successCircle}>
            <Icon name="check" size={48} color="#22c55e" />
          </View>
          <Text style={s.successTitle}>Payment Received</Text>
          <Text style={s.successSub}>
            {selected ? `${selected.invoice_number} — ${fmt(selected.outstanding)}` : ''}
          </Text>
          <TouchableOpacity style={s.receiptBtn} onPress={shareReceipt}>
            <Icon name="send" size={16} color="#f97316" />
            <Text style={s.receiptBtnText}>Send receipt</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.doneBtn} onPress={() => router.back()}>
            <Text style={s.doneBtnText}>Done</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.anotherBtn} onPress={() => { setSelected(null); setStage('select') }}>
            <Text style={s.anotherBtnText}>Take another payment</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  // ─── Error state ─────────────────────────────────────────────────
  if (stage === 'error') {
    return (
      <SafeAreaView style={s.container}>
        <Stack.Screen options={{ title: 'Tap to Pay', headerTintColor: '#f97316' }} />
        <View style={s.centred}>
          <View style={s.errorCircle}>
            <Icon name="x" size={40} color="#ef4444" />
          </View>
          <Text style={s.errorTitle}>{errorInfo?.title ?? 'Payment Failed'}</Text>
          <Text style={s.errorMsg}>{errorInfo?.message}</Text>
          {errorInfo && errorInfo.detail && errorInfo.detail !== errorInfo.message && (
            <Text style={s.errorDetail}>{errorInfo.detail}</Text>
          )}
          <TouchableOpacity style={s.retryBtn} onPress={reset}>
            <Text style={s.retryBtnText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  // ─── Processing states ───────────────────────────────────────────
  if (stage === 'connecting' || stage === 'collecting' || stage === 'confirming') {
    // Apple Tap to Pay review requirement 3.9.1: while the reader is
    // configuring (only happens the first time), show progress + a note
    // that Tap to Pay isn't ready yet, instead of a bare "Connecting…" spinner.
    const label =
      stage === 'connecting' ? (configProgress !== null ? `Configuring Tap to Pay… ${configProgress}%` : 'Connecting reader…') :
      stage === 'collecting' ? 'Tap card or device to pay' :
      'Confirming payment…'
    const icon: IconName =
      stage === 'connecting' ? 'wifi' :
      stage === 'collecting' ? 'credit-card' :
      'loader'

    return (
      <SafeAreaView style={s.container}>
        <Stack.Screen options={{ title: 'Tap to Pay', headerTintColor: '#f97316' }} />
        <View style={s.centred}>
          {stage === 'collecting' ? (
            <View style={s.tapCircle}>
              <Icon name="credit-card" size={52} color="#f97316" />
            </View>
          ) : (
            <ActivityIndicator size="large" color="#f97316" style={{ marginBottom: 24 }} />
          )}
          <Text style={s.processingLabel}>{label}</Text>
          {stage === 'connecting' && configProgress !== null && (
            <Text style={s.processingHint}>Tap to Pay isn’t ready yet — this only happens once on this iPhone.</Text>
          )}
          {selected && (
            <Text style={s.processingAmount}>{fmt(selected.outstanding)}</Text>
          )}
          {stage === 'collecting' && (
            <TouchableOpacity
              style={s.cancelBtn}
              onPress={cancelPayment}
            >
              <Text style={s.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    )
  }

  // ─── Confirm state (invoice selected, show summary + Start) ──────
  if (stage === 'confirm' && selected) {
    return (
      <SafeAreaView style={s.container}>
        <Stack.Screen options={{ title: 'Tap to Pay', headerTintColor: '#f97316' }} />
        <View style={{ flex: 1, padding: 20 }}>

          <TouchableOpacity style={s.backRow} onPress={() => setStage('select')}>
            <Icon name="chevron-left" size={18} color="#f97316" />
            <Text style={s.backText}>All invoices</Text>
          </TouchableOpacity>

          <View style={s.confirmCard}>
            <Text style={s.confirmLabel}>Amount due</Text>
            <Text style={s.confirmAmount}>{fmt(selected.outstanding)}</Text>
            {selected.amount_paid > 0 && (
              <Text style={s.confirmPartial}>
                ({fmt(selected.amount_paid)} of {fmt(selected.total)} already paid)
              </Text>
            )}
            <View style={s.confirmDivider} />
            <View style={s.confirmMeta}>
              <Text style={s.confirmMetaLabel}>Invoice</Text>
              <Text style={s.confirmMetaValue}>{selected.invoice_number}</Text>
            </View>
            {selected.customer_name && (
              <View style={s.confirmMeta}>
                <Text style={s.confirmMetaLabel}>Customer</Text>
                <Text style={s.confirmMetaValue}>{selected.customer_name}</Text>
              </View>
            )}
            {selected.job_title && (
              <View style={s.confirmMeta}>
                <Text style={s.confirmMetaLabel}>Job</Text>
                <Text style={s.confirmMetaValue}>{selected.job_title}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity style={s.payBtn} onPress={startPayment} activeOpacity={0.85}>
            <Icon name="credit-card" size={20} color="#fff" />
            {/* Apple Tap to Pay HIG requires the final checkout button read exactly
                "Tap to Pay on iPhone" on iOS — https://developer.apple.com/design/human-interface-guidelines/tap-to-pay-on-iphone
                (feedback from the 2026-08-21 entitlement review). This screen also
                supports Android via Stripe Terminal (see the Platform.OS === 'android'
                branch above) — the Apple-specific copy must not show there. */}
            <Text style={s.payBtnText}>{Platform.OS === 'ios' ? 'Tap to Pay on iPhone' : 'Collect Payment'}</Text>
          </TouchableOpacity>

          <Text style={s.payHint}>Customer taps their card, phone, or watch.</Text>
        </View>
      </SafeAreaView>
    )
  }

  // ─── Select state (invoice list) ─────────────────────────────────
  return (
    <SafeAreaView style={s.container}>
      <Stack.Screen options={{ title: 'Tap to Pay', headerTintColor: '#f97316' }} />

      {loading ? (
        <ActivityIndicator style={{ marginTop: 60 }} color="#f97316" />
      ) : (
        <FlatList
          data={invoices}
          keyExtractor={i => i.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#f97316" />}
          ListHeaderComponent={
            <Text style={s.listHeader}>Select an invoice to collect payment for</Text>
          }
          ListEmptyComponent={
            <View style={s.empty}>
              <Icon name="check-circle" size={40} color="#d1d5db" />
              <Text style={s.emptyText}>No outstanding invoices</Text>
            </View>
          }
          renderItem={({ item }) => {
            const color = STATUS_COLOR[item.status] ?? '#9ca3af'
            return (
              <TouchableOpacity style={s.card} onPress={() => selectInvoice(item)} activeOpacity={0.7}>
                <View style={{ flex: 1 }}>
                  <Text style={s.invNumber}>{item.invoice_number}</Text>
                  {item.customer_name && <Text style={s.invCustomer}>{item.customer_name}</Text>}
                  {item.job_title && <Text style={s.invJob} numberOfLines={1}>{item.job_title}</Text>}
                </View>
                <View style={s.cardRight}>
                  <Text style={s.invAmount}>{fmt(item.outstanding)}</Text>
                  <View style={[s.statusDot, { backgroundColor: color }]} />
                </View>
              </TouchableOpacity>
            )
          }}
        />
      )}
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  listHeader: { fontSize: 13, color: '#6b7280', fontWeight: '500', marginBottom: 4, textAlign: 'center' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  invNumber: { fontSize: 12, color: '#6b7280', fontWeight: '600', letterSpacing: 0.4 },
  invCustomer: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 },
  invJob: { fontSize: 13, color: '#6b7280', marginTop: 1 },
  invAmount: { fontSize: 17, fontWeight: '800', color: '#111827' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 14 },
  emptyText: { color: '#6b7280', fontSize: 15 },

  // confirm
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 20 },
  backText: { color: '#f97316', fontSize: 14, fontWeight: '600' },
  confirmCard: {
    backgroundColor: '#fff', borderRadius: 20, padding: 24, marginBottom: 24,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
    alignItems: 'center',
  },
  confirmLabel: { fontSize: 13, color: '#6b7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  confirmAmount: { fontSize: 44, fontWeight: '800', color: '#111827', letterSpacing: -1 },
  confirmPartial: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  confirmDivider: { height: 1, backgroundColor: '#f3f4f6', width: '100%', marginVertical: 20 },
  confirmMeta: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingVertical: 5 },
  confirmMetaLabel: { fontSize: 13, color: '#6b7280' },
  confirmMetaValue: { fontSize: 13, fontWeight: '600', color: '#374151' },
  payBtn: {
    backgroundColor: '#22c55e', borderRadius: 16, paddingVertical: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  payBtnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  payHint: { textAlign: 'center', color: '#6b7280', fontSize: 13, marginTop: 14 },

  // processing
  processingLabel: { fontSize: 20, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 8 },
  processingHint: { fontSize: 13, color: '#9ca3af', textAlign: 'center', marginBottom: 16, paddingHorizontal: 12 },
  processingAmount: { fontSize: 36, fontWeight: '800', color: '#f97316', marginBottom: 32 },
  tapCircle: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: '#fff7ed', borderWidth: 3, borderColor: '#fed7aa',
    alignItems: 'center', justifyContent: 'center', marginBottom: 28,
  },
  cancelBtn: { marginTop: 24, paddingVertical: 12, paddingHorizontal: 32, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cancelBtnText: { color: '#6b7280', fontWeight: '600', fontSize: 15 },

  // success
  successCircle: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: '#dcfce7', alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
  successTitle: { fontSize: 26, fontWeight: '800', color: '#111827', marginBottom: 8 },
  successSub: { fontSize: 15, color: '#6b7280', marginBottom: 20 },
  receiptBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#fed7aa',
    backgroundColor: '#fff7ed', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 20, marginBottom: 20,
  },
  receiptBtnText: { color: '#f97316', fontWeight: '700', fontSize: 14 },
  doneBtn: { backgroundColor: '#22c55e', borderRadius: 14, paddingVertical: 15, paddingHorizontal: 48, marginBottom: 12 },
  doneBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  anotherBtn: { padding: 12 },
  anotherBtnText: { color: '#f97316', fontWeight: '600', fontSize: 14 },

  // error
  errorCircle: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  errorTitle: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 8 },
  errorMsg: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 6 },
  errorDetail: { fontSize: 12, color: '#9ca3af', textAlign: 'center', marginBottom: 32 },
  retryBtn: { backgroundColor: '#f97316', borderRadius: 14, paddingVertical: 15, paddingHorizontal: 40 },
  retryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})
