import { useState, useEffect, useCallback, useMemo, useRef, type RefObject } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, Alert, ActivityIndicator, Modal, Image, Linking, Platform, KeyboardAvoidingView,
} from 'react-native'
import { useLocalSearchParams, router, Stack, useFocusEffect } from 'expo-router'
import { useQuery } from '@powersync/react'
import { SafeAreaView } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as ImagePicker from 'expo-image-picker'
import { WebView } from 'react-native-webview'
import { supabase } from '@/lib/supabase'
import { PriceListDescriptionInput, type PriceListLookupItem } from '@/components/PriceListDescriptionInput'
import { getJobStatuses, resolveStatus, statusHex, DEFAULT_JOB_STATUSES, type JobStatus } from '@/lib/job-statuses'
import { useTimezone } from '@/lib/profile-context'
import { formatDate as formatDateTz, formatDateTime as formatDateTimeTz } from '@/lib/datetime'
import { colors, radius, shadow } from '@/lib/theme'
import { tap as hapticTap, success as hapticSuccess } from '@/lib/haptics'
import { scrollFieldAboveKeyboard } from '@/lib/keyboard'
import { Icon } from '@/lib/icons'
import { TimeEntryEditModal, type EditableTimeEntry } from '@/components/timesheets/TimeEntryEditModal'
import { ScheduleVisitModal } from '@/components/schedule/ScheduleVisitModal'
import { ChangeSiteModal } from '@/components/jobs/ChangeSiteModal'

// Self-contained HTML signature pad — draws to a canvas and posts a PNG data URL
// (or 'EMPTY' if untouched) back to React Native.
const SIGNATURE_HTML = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
 html,body{margin:0;height:100%;overflow:hidden;font-family:-apple-system,sans-serif}
 #wrap{display:flex;flex-direction:column;height:100%}
 #pad{flex:1;touch-action:none;background:#fff;border-bottom:1px dashed #d1d5db}
 #bar{display:flex;gap:8px;padding:10px}
 button{flex:1;padding:14px;border:0;border-radius:10px;font-size:15px;font-weight:700}
 #clear{background:#e5e7eb;color:#374151}
 #save{background:#22c55e;color:#fff}
</style></head>
<body><div id="wrap">
 <canvas id="pad"></canvas>
 <div id="bar"><button id="clear">Clear</button><button id="save">Save & complete</button></div>
</div>
<script>
 var c=document.getElementById('pad'),ctx=c.getContext('2d'),drawing=false,dirty=false;
 function resize(){var r=c.getBoundingClientRect();c.width=r.width*2;c.height=r.height*2;ctx.scale(2,2);ctx.lineWidth=2.5;ctx.lineCap='round';ctx.strokeStyle='#111'}
 function pos(e){var r=c.getBoundingClientRect();var t=e.touches?e.touches[0]:e;return{x:t.clientX-r.left,y:t.clientY-r.top}}
 function start(e){drawing=true;dirty=true;var p=pos(e);ctx.beginPath();ctx.moveTo(p.x,p.y);e.preventDefault()}
 function move(e){if(!drawing)return;var p=pos(e);ctx.lineTo(p.x,p.y);ctx.stroke();e.preventDefault()}
 function end(){drawing=false}
 c.addEventListener('touchstart',start);c.addEventListener('touchmove',move);c.addEventListener('touchend',end);
 c.addEventListener('mousedown',start);c.addEventListener('mousemove',move);c.addEventListener('mouseup',end);
 document.getElementById('clear').onclick=function(){ctx.clearRect(0,0,c.width,c.height);dirty=false};
 document.getElementById('save').onclick=function(){window.ReactNativeWebView.postMessage(dirty?c.toDataURL('image/png'):'EMPTY')};
 window.addEventListener('load',resize);
</script></body></html>`

const ACTIVE_JOB_KEY = 'TRADIEE_ACTIVE_JOB'
type ActiveJob = { jobId: string; timesheetId: string; startedAt: string }
type OpenTimesheet = { id: string; job_id: string | null; started_at: string }

// Visit statuses are a fixed enum (not the company's custom job statuses).
const VISIT_STATUS_COLOR: Record<string, string> = {
  unscheduled: '#6b7280',
  scheduled:   '#3b82f6',
  in_progress: '#f97316',
  on_hold:     '#eab308',
  completed:   '#22c55e',
  cancelled:   '#ef4444',
}

type Job = {
  id: string
  job_number: string
  title: string
  description: string | null
  status: string
  customer_id: string | null
  customer_name: string | null
  customer_phone: string | null
  customer_billing_address: string | null
  site_id: string | null
  site_address: string | null
  site_lat: number | null
  site_lng: number | null
  assigned_to: string | null
  created_at: string
}

type Note = { id: string; body: string; author_id: string | null; created_at: string }
type DiaryEntry = { id: string; entry_date: string; notes: string | null; crew_on_site: string | null; weather: string | null; delays: string | null }
type Material = { id: string; description: string; quantity: number; unit: string | null; unit_price: number; unit_cost?: number | null; markup_pct?: number | null }
type MaterialLine = { price_list_item_id: string | null; description: string; quantity: string; unit: string; unit_cost: string; unit_price: string; markup_pct: string }
type KitComponent = { quantity: number; waste_pct?: number | null; price_list_items: { id: string; name: string; unit: string | null; cost_price: number | null; sell_price: number | null } | null }
type Kit = { id: string; code: string | null; name: string; sell_price: number | null; use_item_sell_total: boolean | null; is_assembly?: boolean | null; assembly_unit?: string | null; kit_items: KitComponent[] }
type MatInsert = { job_id: string; company_id: string; added_by: string | null; price_list_item_id: string | null; description: string; quantity: number; unit: string; unit_cost: number; unit_price: number }
type Visit = { id: string; scheduled_start: string; scheduled_end: string | null; status: string }
type JobInvoice = { id: string; invoice_number: string; status: string; total: number; amount_paid: number; invoice_date: string | null }
type TimeLogEntry = { id: string; job_id: string | null; started_at: string; ended_at: string | null; break_minutes: number; notes: string | null }
type PickerJob = { id: string; job_number: string; title: string }
type Photo = { id: string; storage_path: string; caption: string | null; taken_at: string }
type FormField = { id: string; type: string; label: string; required: boolean; options?: string[] }
type FormTemplate = { id: string; name: string; fields: string; is_active: number }
type FormSubmission = { id: string; template_id: string | null; template_name: string; answers: string; submitted_at: string | null }

export default function JobDetailScreen() {
  const timezone = useTimezone()
  const formatDate = (iso: string) => formatDateTz(iso, timezone, { month: 'short', day: 'numeric', year: 'numeric' })
  const formatDateTime = (iso: string) => formatDateTimeTz(iso, timezone, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  const { id, openSchedule } = useLocalSearchParams<{ id: string; openSchedule?: string }>()
  const [showAddNote, setShowAddNote] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [showDiaryForm, setShowDiaryForm] = useState(false)
  const [diaryForm, setDiaryForm] = useState({ notes: '', crew_on_site: '', weather: '', delays: '' })
  const [savingDiary, setSavingDiary] = useState(false)
  const [messageText, setMessageText] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [role, setRole] = useState<string | null>(null)
  // Fetched from the server, not computed locally: quotes are deliberately
  // not synced to staff devices (sync-rules.yaml — "Never quotes/invoices"),
  // so there is no local data to compute "fully invoiced" from on a
  // technician's phone. See app/api/jobs/[id]/lock-status/route.ts.
  const [lockStatus, setLockStatus] = useState<{ locked: boolean; overridden: boolean } | null>(null)
  const [togglingLock, setTogglingLock] = useState(false)
  // Only used to align message bubbles (mine vs theirs). Author *names* aren't
  // shown on mobile: `profiles` isn't in the PowerSync client schema, so a name
  // can't be resolved offline, and adding that table would mean sync-rule and
  // publication changes this feature deliberately avoided (see
  // JOB_MESSAGING_SCOPE.md). Few enough people are on one job for this to read fine.
  const [userId, setUserId] = useState<string | null>(null)
  const [materialLine, setMaterialLine] = useState<MaterialLine>({ price_list_item_id: null, description: '', quantity: '1', unit: 'ea', unit_cost: '0', unit_price: '', markup_pct: '' })
  const [savingMaterial, setSavingMaterial] = useState(false)
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null)
  const [optimisticMaterials, setOptimisticMaterials] = useState<Material[]>([])
  const [kits, setKits] = useState<Kit[]>([])
  const [showKitPicker, setShowKitPicker] = useState(false)
  const [addingKit, setAddingKit] = useState(false)
  // Assembly kits ask "how many m²/lm/..." before adding — this holds which
  // kit/mode is mid-prompt, swapping the kit list for a quantity input in the
  // same modal rather than a second one.
  const [assemblyPrompt, setAssemblyPrompt] = useState<{ kit: Kit; mode: 'bundle' | 'split' } | null>(null)
  const [assemblyQtyText, setAssemblyQtyText] = useState('1')
  const [showStatusPicker, setShowStatusPicker] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null)
  const [togglingTimer, setTogglingTimer] = useState(false)
  const [elapsed, setElapsed] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const [statuses, setStatuses] = useState<JobStatus[]>(DEFAULT_JOB_STATUSES)
  const [showComplete, setShowComplete] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null)
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [companyMarkupEnabled, setCompanyMarkupEnabled] = useState(false)
  const [fillTemplate, setFillTemplate] = useState<FormTemplate | null>(null)
  const [fillAnswers, setFillAnswers] = useState<Record<string, string>>({})
  const [savingForm, setSavingForm] = useState(false)
  const [showInvoice, setShowInvoice] = useState(false)
  const [showScheduleVisit, setShowScheduleVisit] = useState(false)
  const [showChangeSite, setShowChangeSite] = useState(false)
  const [invMode, setInvMode] = useState<'full' | 'actuals' | 'deposit' | 'progress'>('full')
  const [invPct, setInvPct] = useState('50')
  const [invAmount, setInvAmount] = useState('')
  const [invDepositUnit, setInvDepositUnit] = useState<'$' | '%'>('$')
  const [invoicing, setInvoicing] = useState(false)
  const [formsY, setFormsY] = useState(0)
  const scrollRef = useRef<ScrollView>(null)
  const noteInputRef = useRef<TextInput>(null)
  const materialQtyRef = useRef<TextInput>(null)
  const materialUnitRef = useRef<TextInput>(null)
  const materialPriceRef = useRef<TextInput>(null)
  const materialCostRef = useRef<TextInput>(null)
  const materialMarkupRef = useRef<TextInput>(null)

  const focusField = (ref: RefObject<TextInput | null>) => {
    setTimeout(() => scrollFieldAboveKeyboard(scrollRef, ref, 12), 50)
  }

  // Mirrors the web JobMaterials component: while a markup % is entered,
  // unit_price is derived from cost. Clearing markup_pct hands control back
  // to typing unit_price directly.
  const setMaterialCost = (v: string) => setMaterialLine(line => {
    const markup = parseFloat(line.markup_pct)
    const cost = parseFloat(v) || 0
    const price = line.markup_pct.trim() && !Number.isNaN(markup) ? (cost * (1 + markup / 100)).toFixed(2) : line.unit_price
    return { ...line, unit_cost: v, unit_price: price }
  })
  const setMaterialMarkup = (v: string) => setMaterialLine(line => {
    const markup = parseFloat(v)
    const cost = parseFloat(line.unit_cost) || 0
    const price = v.trim() && !Number.isNaN(markup) ? (cost * (1 + markup / 100)).toFixed(2) : line.unit_price
    return { ...line, markup_pct: v, unit_price: price }
  })

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('profiles').select('company_id').eq('id', user.id).single()
        .then(({ data: profile }) => {
          if (profile?.company_id) {
            setCompanyId(profile.company_id)
            getJobStatuses(profile.company_id).then(setStatuses)
            supabase.from('companies').select('name, logo_url, job_material_markup_enabled').eq('id', profile.company_id).single()
              .then(({ data: company }) => {
                setCompanyName(company?.name ?? null)
                setCompanyLogoUrl(company?.logo_url ?? null)
                setCompanyMarkupEnabled(!!company?.job_material_markup_enabled)
              })
          }
        })
    })
  }, [])

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem(ACTIVE_JOB_KEY).then(raw => {
      let aj: ActiveJob | null = null
      if (raw) {
        try {
          aj = JSON.parse(raw)
        } catch {
          AsyncStorage.removeItem(ACTIVE_JOB_KEY)
        }
      }
      setActiveJob(aj?.jobId === id ? aj : null)
    })
  }, [id]))

  useEffect(() => {
    if (!activeJob) { setElapsed(''); return }
    const tick = () => {
      const mins = Math.round((Date.now() - new Date(activeJob.startedAt).getTime()) / 60000)
      setElapsed(`${Math.floor(mins / 60)}h ${mins % 60}m`)
    }
    tick()
    const t = setInterval(tick, 60000)
    return () => clearInterval(t)
  }, [activeJob])

  async function startJob() {
    setTogglingTimer(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setTogglingTimer(false); return }
    const { data: profile } = await supabase.from('profiles').select('company_id').eq('id', user.id).single()
    const now = new Date().toISOString()
    const reconcileOpenTimer = async () => {
      const { data: open } = await supabase
        .from('timesheets')
        .select('id, job_id, started_at')
        .eq('profile_id', user.id)
        .is('ended_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (!open) return false
      const existingOpen = open as OpenTimesheet
      const aj: ActiveJob = { jobId: existingOpen.job_id ?? id!, timesheetId: existingOpen.id, startedAt: existingOpen.started_at }
      await AsyncStorage.setItem(ACTIVE_JOB_KEY, JSON.stringify(aj))
      if (existingOpen.job_id === id) setActiveJob(aj)
      else Alert.alert('Timer already running', 'Stop your current job timer before starting another one.')
      return true
    }
    const { data: existing } = await supabase
      .from('timesheets')
      .select('id, job_id, started_at')
      .eq('profile_id', user.id)
      .is('ended_at', null)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (existing) {
      const existingOpen = existing as OpenTimesheet
      const aj: ActiveJob = { jobId: existingOpen.job_id ?? id!, timesheetId: existingOpen.id, startedAt: existingOpen.started_at }
      await AsyncStorage.setItem(ACTIVE_JOB_KEY, JSON.stringify(aj))
      if (existingOpen.job_id === id) setActiveJob(aj)
      else Alert.alert('Timer already running', 'Stop your current job timer before starting another one.')
      setTogglingTimer(false)
      return
    }
    const { data, error } = await supabase.from('timesheets').insert({
      job_id: id, profile_id: user.id, company_id: profile?.company_id,
      started_at: now, is_billable: true,
    }).select('id').single()
    if (error) {
      if ((error as { code?: string }).code === '23505' && await reconcileOpenTimer()) {
        setTogglingTimer(false)
        return
      }
      Alert.alert('Error', error.message)
      setTogglingTimer(false)
      return
    }
    const aj: ActiveJob = { jobId: id!, timesheetId: data.id, startedAt: now }
    await AsyncStorage.setItem(ACTIVE_JOB_KEY, JSON.stringify(aj))
    setActiveJob(aj)
    setTogglingTimer(false)
    hapticTap()
  }

  async function stopJob() {
    if (!activeJob) return
    setTogglingTimer(true)
    const { error } = await supabase.from('timesheets')
      .update({ ended_at: new Date().toISOString() })
      .eq('id', activeJob.timesheetId)
    if (error) { Alert.alert('Error', error.message); setTogglingTimer(false); return }
    await AsyncStorage.removeItem(ACTIVE_JOB_KEY)
    setActiveJob(null)
    setTogglingTimer(false)
    hapticTap()
  }

  const { data: jobs, isLoading, refresh: refreshJob } = useQuery<Job>(
    `SELECT j.id, j.job_number, j.title, j.description, j.status, j.assigned_to, j.created_at, j.customer_id, j.site_id,
            c.name AS customer_name, c.phone AS customer_phone,
            c.billing_address AS customer_billing_address,
            s.address AS site_address, s.lat AS site_lat, s.lng AS site_lng
     FROM jobs j
     LEFT JOIN customers c ON c.id = j.customer_id
     LEFT JOIN customer_sites s ON s.id = j.site_id
     WHERE j.id = ?`,
    [id]
  )
  const job = jobs?.[0]
  const jobAddress = job?.site_address ?? job?.customer_billing_address ?? null

  // Auto-open the schedule sheet when arriving from "Schedule now" on quote
  // conversion (?openSchedule=1) — one-shot, only fires once job data is ready.
  useEffect(() => {
    if (openSchedule === '1' && job) setShowScheduleVisit(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSchedule, !!job])

  function callPhone(phone: string) {
    Linking.openURL(`tel:${phone.replace(/[^+\d]/g, '')}`).catch(() =>
      Alert.alert('Could not place call', phone)
    )
  }

  function openInMaps() {
    // Prefer exact coordinates when geocoded; otherwise hand the address string to
    // the platform's default maps app (Apple Maps on iOS, Google Maps on Android).
    const hasCoords = job?.site_lat != null && job?.site_lng != null
    const label = encodeURIComponent(jobAddress ?? job?.customer_name ?? 'Job')
    let url: string
    if (Platform.OS === 'ios') {
      url = hasCoords
        ? `http://maps.apple.com/?ll=${job!.site_lat},${job!.site_lng}&q=${label}`
        : `http://maps.apple.com/?q=${encodeURIComponent(jobAddress ?? '')}`
    } else {
      url = hasCoords
        ? `geo:${job!.site_lat},${job!.site_lng}?q=${job!.site_lat},${job!.site_lng}(${label})`
        : `geo:0,0?q=${encodeURIComponent(jobAddress ?? '')}`
    }
    Linking.openURL(url).catch(() => Alert.alert('Could not open maps', jobAddress ?? ''))
  }

  // Notes and messages share job_notes, split by `kind` (migration
  // 20260812100000). The `kind is null` tolerance matters: a device that
  // synced job_notes rows before that migration holds them without the
  // column, and a bare `kind = 'note'` would make every old note vanish
  // from the app until it resynced.
  const { data: notes, refresh: refreshNotes } = useQuery<Note>(
    `SELECT id, body, author_id, created_at FROM job_notes
     WHERE job_id = ? AND (kind IS NULL OR kind = 'note')
     ORDER BY created_at DESC`,
    [id]
  )

  // Ascending — a conversation reads oldest-first. No null tolerance here:
  // a row without `kind` is never a message.
  const { data: messages, refresh: refreshMessages } = useQuery<Note>(
    `SELECT id, body, author_id, created_at FROM job_notes
     WHERE job_id = ? AND kind = 'message'
     ORDER BY created_at ASC`,
    [id]
  )

  // Marks the thread read the moment the job is opened (clears the jobs-list
  // unread dot), and again on every subsequent message while the screen
  // stays open. job_thread_reads is deliberately not PowerSync-synced
  // (unread badges can require connectivity — see JOB_MESSAGING_SCOPE.md),
  // so this writes straight to Supabase rather than through the local db.
  const prevMessageCount = useRef<number | null>(null)
  const [newMessageBanner, setNewMessageBanner] = useState(false)
  const messagesY = useRef(0)

  useEffect(() => {
    if (!userId || !messages) return
    const count = messages.length
    if (prevMessageCount.current !== null && count > prevMessageCount.current) {
      const latest = messages[messages.length - 1]
      if (latest && latest.author_id !== userId) setNewMessageBanner(true)
    }
    prevMessageCount.current = count
    supabase.from('job_thread_reads')
      .upsert({ profile_id: userId, job_id: id, last_read_at: new Date().toISOString() }, { onConflict: 'profile_id,job_id' })
      .then(() => {})
  }, [userId, messages, id])

  useEffect(() => {
    if (!newMessageBanner) return
    const t = setTimeout(() => setNewMessageBanner(false), 5000)
    return () => clearTimeout(t)
  }, [newMessageBanner])

  // One row per job per day — the DB enforces this (unique(job_id, entry_date)),
  // logging again today updates the same row rather than creating a second one.
  const { data: diaryEntries, refresh: refreshDiary } = useQuery<DiaryEntry>(
    `SELECT id, entry_date, notes, crew_on_site, weather, delays FROM job_diary_entries
     WHERE job_id = ? ORDER BY entry_date DESC LIMIT 14`,
    [id]
  )
  // en-CA gives YYYY-MM-DD directly — matches Postgres `date` text form, in
  // the company's own timezone rather than the device's, so a crew logging
  // near midnight lands on the day the job actually happened.
  const todayLocal = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date())
  const todaysDiaryEntry = (diaryEntries ?? []).find(d => d.entry_date === todayLocal) ?? null

  function openDiaryForm() {
    setDiaryForm(todaysDiaryEntry
      ? {
          notes: todaysDiaryEntry.notes ?? '',
          crew_on_site: todaysDiaryEntry.crew_on_site ?? '',
          weather: todaysDiaryEntry.weather ?? '',
          delays: todaysDiaryEntry.delays ?? '',
        }
      : { notes: '', crew_on_site: '', weather: '', delays: '' })
    setShowDiaryForm(true)
  }

  async function saveDiaryEntry() {
    if (!companyId) return
    setSavingDiary(true)
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('job_diary_entries').upsert({
      job_id: id,
      company_id: companyId,
      author_id: user?.id ?? null,
      entry_date: todayLocal,
      notes: diaryForm.notes.trim() || null,
      crew_on_site: diaryForm.crew_on_site.trim() || null,
      weather: diaryForm.weather.trim() || null,
      delays: diaryForm.delays.trim() || null,
    }, { onConflict: 'job_id,entry_date' })
    setSavingDiary(false)
    if (error) { Alert.alert('Could not save', error.message); return }
    setShowDiaryForm(false)
    refreshDiary?.()
    hapticSuccess()
  }

  async function refreshLockStatus() {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return
    try {
      const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
      const res = await fetch(`${apiBase}/api/jobs/${id}/lock-status`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      if (res.ok) setLockStatus(await res.json())
    } catch {
      // Non-fatal: no banner, but the DB trigger still enforces the lock —
      // this endpoint is discovery/UX only.
    }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null))
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) return
      supabase.from('profiles').select('role').eq('id', session.user.id).single()
        .then(({ data }) => setRole(data?.role ?? null))
    })
    refreshLockStatus()
  }, [id])

  function toggleJobLock(next: boolean) {
    if (role !== 'owner' && role !== 'admin') return
    const run = async () => {
      setTogglingLock(true)
      const { error } = await supabase.from('jobs').update({ invoice_lock_override: next }).eq('id', id)
      setTogglingLock(false)
      if (error) { Alert.alert('Error', error.message); return }
      await refreshLockStatus()
    }
    // Alert.alert is the RN equivalent of window.confirm — there is no
    // synchronous confirm() on this platform.
    if (next) {
      Alert.alert(
        'Unlock this job?',
        'It will become editable again even though it has been invoiced in full.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Unlock', onPress: run }]
      )
    } else {
      run()
    }
  }

  const { data: materials, refresh: refreshMaterials } = useQuery<Material>(
    `SELECT id, description, quantity, unit, unit_price, unit_cost, markup_pct
     FROM job_materials WHERE job_id = ?
     ORDER BY created_at ASC`,
    [id]
  )

  useEffect(() => {
    if (!materials?.length) return
    setOptimisticMaterials(prev => prev.filter(pending => !materials.some(m => m.id === pending.id)))
  }, [materials])

  const { data: jobInvoices, refresh: refreshInvoices } = useQuery<JobInvoice>(
    `SELECT id, invoice_number, status, total, amount_paid, invoice_date
     FROM invoices WHERE job_id = ?
     ORDER BY invoice_date ASC, created_at ASC`,
    [id]
  )

  const { data: jobTimesheets, refresh: refreshTimesheets } = useQuery<TimeLogEntry>(
    `SELECT id, job_id, started_at, ended_at, break_minutes, notes
     FROM timesheets WHERE job_id = ?
     ORDER BY started_at DESC`,
    [id]
  )
  const [editingTimeEntry, setEditingTimeEntry] = useState<EditableTimeEntry | null>(null)

  const { data: pickerJobs } = useQuery<PickerJob>(
    `SELECT id, job_number, title FROM jobs WHERE company_id = ? ORDER BY job_number`,
    [companyId ?? '']
  )

  const { data: priceItems } = useQuery<PriceListLookupItem>(
    // Materials only — labour and sundries must never become job_materials rows,
    // or they'd be ordered from a supplier when raising POs from the job.
    `SELECT id, name, unit, sell_price, cost_price, category
     FROM price_list_items
     WHERE company_id = ? AND is_active = 1
       AND (type IS NULL OR type NOT IN ('labour', 'misc'))
     ORDER BY name ASC`,
    [companyId ?? '']
  )

  const { data: visits, refresh: refreshVisits } = useQuery<Visit>(
    `SELECT id, scheduled_start, scheduled_end, status
     FROM job_visits WHERE job_id = ?
     ORDER BY scheduled_start ASC`,
    [id]
  )

  const { data: photos, refresh: refreshPhotos } = useQuery<Photo>(
    `SELECT id, storage_path, caption, taken_at FROM job_photos
     WHERE job_id = ? ORDER BY taken_at ASC`,
    [id]
  )

  const { data: formTemplates } = useQuery<FormTemplate>(
    `SELECT id, name, fields, is_active FROM form_templates
     WHERE company_id = ? AND is_active = 1 ORDER BY name ASC`,
    [companyId ?? '']
  )

  const { data: formSubmissions, refresh: refreshFormSubmissions } = useQuery<FormSubmission>(
    `SELECT id, template_id, template_name, answers, submitted_at FROM form_submissions
     WHERE job_id = ?`,
    [id]
  )

  function submissionFor(templateId: string) {
    return (formSubmissions ?? []).find(s => s.template_id === templateId)
  }

  function openForm(template: FormTemplate) {
    const existing = submissionFor(template.id)
    setFillAnswers(existing ? JSON.parse(existing.answers || '{}') : {})
    setFillTemplate(template)
  }

  async function saveForm() {
    if (!fillTemplate || !companyId) return
    setSavingForm(true)
    try {
      const existing = submissionFor(fillTemplate.id)
      const payload = {
        job_id: id,
        company_id: companyId,
        template_id: fillTemplate.id,
        template_name: fillTemplate.name,
        answers: fillAnswers,
        submitted_by: (await supabase.auth.getUser()).data.user?.id ?? null,
        submitted_at: new Date().toISOString(),
      }
      const { error } = existing
        ? await supabase.from('form_submissions').update(payload).eq('id', existing.id)
        : await supabase.from('form_submissions').insert(payload)
      if (error) throw new Error(error.message)
      refreshFormSubmissions?.()
      hapticSuccess()
      setFillTemplate(null)
    } catch (e: any) {
      Alert.alert('Could not save form', e.message ?? 'Unknown error')
    } finally {
      setSavingForm(false)
    }
  }

  useEffect(() => {
    if (!photos?.length) return
    // Job photos live in the public R2 bucket — build the URL from the key.
    const base = (process.env.EXPO_PUBLIC_R2_PUBLIC_BASE_URL ?? '').replace(/\/$/, '')
    setPhotoUrls(prev => {
      const next = { ...prev }
      photos.forEach(p => { if (!next[p.id]) next[p.id] = `${base}/${p.storage_path}` })
      return next
    })
  }, [photos])

  async function addPhoto(source: 'camera' | 'gallery') {
    const perm = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (perm.status !== 'granted') {
      Alert.alert('Permission required', `Please allow ${source} access in Settings.`)
      return
    }
    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false, base64: true })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7, allowsMultipleSelection: false, mediaTypes: ImagePicker.MediaTypeOptions.Images, base64: true })
    if (result.canceled || !result.assets[0]) return

    setUploadingPhoto(true)
    try {
      const asset = result.assets[0]
      const ext = (asset.uri.split('.').pop() ?? 'jpg').toLowerCase()
      const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`

      // Get a presigned R2 upload URL from the web API (bearer-authenticated)
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Not signed in')
      const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
      const signRes = await fetch(`${apiBase}/api/storage/upload-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ kind: 'job-photo', jobId: id, ext, contentType }),
      })
      if (!signRes.ok) throw new Error((await signRes.json()).error ?? 'Could not get upload URL')
      const { url, key } = await signRes.json()

      // RN fetch can't PUT a {uri} object as a raw body ("unsupported BodyInit type").
      // Decode the picker's base64 to bytes and PUT that — the approach Supabase's
      // own RN guide uses because Blob uploads are unreliable on device.
      if (!asset.base64) throw new Error('Could not read image data')
      const binary = atob(asset.base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const put = await fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body: bytes.buffer })
      if (!put.ok) throw new Error('Upload to storage failed')

      const { data: profile } = await supabase.from('profiles').select('company_id').eq('id', session.user.id).single()
      await supabase.from('job_photos').insert({
        job_id: id, uploaded_by: session.user.id, company_id: profile?.company_id,
        storage_path: key, taken_at: new Date().toISOString(),
      })
      refreshPhotos?.()
    } catch (e: any) {
      Alert.alert('Upload failed', e.message ?? 'Unknown error')
    } finally {
      setUploadingPhoto(false)
    }
  }

  function promptPhotoSource() {
    Alert.alert('Add Photo', 'Choose source', [
      { text: 'Camera', onPress: () => addPhoto('camera') },
      { text: 'Photo Library', onPress: () => addPhoto('gallery') },
      { text: 'Cancel', style: 'cancel' },
    ])
  }

  function editMaterial(m: Material) {
    setEditingMaterialId(m.id)
    setMaterialLine({
      price_list_item_id: null,
      description: m.description,
      quantity: String(m.quantity),
      unit: m.unit ?? 'ea',
      unit_cost: m.unit_cost != null ? String(m.unit_cost) : '0',
      unit_price: String(m.unit_price),
      markup_pct: m.markup_pct != null ? String(m.markup_pct) : '',
    })
  }

  function cancelEditMaterial() {
    setEditingMaterialId(null)
    setMaterialLine({ price_list_item_id: null, description: '', quantity: '1', unit: 'ea', unit_cost: '0', unit_price: '', markup_pct: '' })
  }

  function deleteMaterial(m: Material) {
    Alert.alert('Delete material?', m.description, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setOptimisticMaterials(prev => prev.filter(x => x.id !== m.id))
          const { error } = await supabase.from('job_materials').delete().eq('id', m.id)
          if (error) { Alert.alert('Could not delete material', error.message); return }
          refreshMaterials?.()
        },
      },
    ])
  }

  async function addMaterial() {
    if (!companyId || !materialLine.description.trim()) return
    const qty = parseFloat(materialLine.quantity) || 1
    const unitCost = parseFloat(materialLine.unit_cost) || 0
    const unitPrice = parseFloat(materialLine.unit_price) || 0
    // No `canMarkup` gate here: the markup input is only ever rendered when
    // canMarkupItems is true, so a non-privileged user's materialLine.markup_pct
    // can only be non-empty via editMaterial() carrying forward an existing
    // value they can't edit. Gating on role here would silently null out that
    // untouched value on every edit by a non-privileged user.
    const markupPct = materialLine.markup_pct.trim() ? parseFloat(materialLine.markup_pct) : null
    setSavingMaterial(true)
    // job_materials has no update RLS policy — "editing" a line deletes the
    // old row and inserts the new one, same as the web app's own pattern.
    if (editingMaterialId) {
      await supabase.from('job_materials').delete().eq('id', editingMaterialId)
      setOptimisticMaterials(prev => prev.filter(x => x.id !== editingMaterialId))
    }
    const { data: { user } } = await supabase.auth.getUser()
    const payload = {
      job_id: id,
      company_id: companyId,
      added_by: user?.id ?? null,
      price_list_item_id: materialLine.price_list_item_id,
      description: materialLine.description.trim(),
      quantity: qty,
      unit: materialLine.unit || 'ea',
      unit_cost: unitCost,
      unit_price: unitPrice,
      markup_pct: markupPct,
    }
    const { data, error } = await supabase
      .from('job_materials')
      .insert(payload)
      .select('id, description, quantity, unit, unit_price, unit_cost, markup_pct')
      .single()
    setSavingMaterial(false)
    if (error) { Alert.alert('Could not add material', error.message); return }
    setOptimisticMaterials(prev => [
      ...prev,
      data ?? {
        id: `pending-${Date.now()}`,
        description: payload.description,
        quantity: payload.quantity,
        unit: payload.unit,
        unit_price: payload.unit_price,
        unit_cost: payload.unit_cost,
        markup_pct: payload.markup_pct,
      },
    ])
    setMaterialLine({ price_list_item_id: null, description: '', quantity: '1', unit: 'ea', unit_cost: '0', unit_price: '', markup_pct: '' })
    setEditingMaterialId(null)
    refreshMaterials?.()
    hapticSuccess()
  }

  // Kits aren't synced to the device (sync-rules.yaml only carries
  // price_list_items), so fetch them online — consistent with addMaterial,
  // which already writes job_materials straight to Supabase, not the offline
  // queue, so the screen is online whenever items get added anyway.
  useEffect(() => {
    if (!companyId) return
    let cancelled = false
    supabase
      .from('kits')
      .select('id, code, name, sell_price, use_item_sell_total, is_assembly, assembly_unit, kit_items(quantity, waste_pct, price_list_items(id, name, unit, cost_price, sell_price))')
      .eq('company_id', companyId)
      .order('name')
      .then(({ data }) => { if (!cancelled) setKits((data as Kit[] | null) ?? []) })
    return () => { cancelled = true }
  }, [companyId])

  // For an assembly kit, kit_items.quantity means "per 1 assembly_unit" and
  // waste_pct adds wastage on top — drivingQty is how many units this job
  // needs. A non-assembly kit always passes drivingQty=1 with no waste_pct
  // ever set, so this reduces to exactly the pre-assembly behaviour.
  function componentQty(ki: KitComponent, drivingQty: number) {
    return Number(ki.quantity) * drivingQty * (1 + Number(ki.waste_pct ?? 0) / 100)
  }

  // Bundle = one aggregate "kit" line at the kit price. Split = one editable,
  // stock-tracked line per component, so a tech can swap/delete a single part
  // on site. Both consume component stock identically.
  async function addKit(kit: Kit, mode: 'bundle' | 'split', drivingQty = 1) {
    if (!companyId || addingKit) return
    const components = kit.kit_items.filter(ki => ki.price_list_items)
    if (components.length === 0) return
    setAddingKit(true)
    const { data: { user } } = await supabase.auth.getUser()
    const compRows: MatInsert[] = components.map(ki => {
      const p = ki.price_list_items!
      return {
        job_id: id, company_id: companyId, added_by: user?.id ?? null,
        price_list_item_id: p.id, description: p.name, quantity: componentQty(ki, drivingQty),
        unit: p.unit || 'ea', unit_cost: Number(p.cost_price) || 0,
        unit_price: Number(p.sell_price) || Number(p.cost_price) || 0,
      }
    })
    let rows: MatInsert[]
    if (mode === 'split') {
      rows = compRows
    } else {
      // Bundle mode sums are already "per 1 unit" (each compRow's quantity
      // already carries drivingQty), so divide it back out to keep
      // unit_cost/unit_price per-unit — the line reads "12 m² @ $x", not a
      // giant unit_price for a quantity of 1.
      const kitCostPerUnit = compRows.reduce((s, r) => s + r.unit_cost * r.quantity, 0) / drivingQty
      const kitSellPerUnit = kit.use_item_sell_total
        ? compRows.reduce((s, r) => s + r.unit_price * r.quantity, 0) / drivingQty
        : Number(kit.sell_price) || 0
      rows = [{
        job_id: id, company_id: companyId, added_by: user?.id ?? null,
        price_list_item_id: null, description: kit.code ? `${kit.name} (${kit.code})` : kit.name,
        quantity: kit.is_assembly ? drivingQty : 1, unit: kit.is_assembly ? (kit.assembly_unit || 'unit') : 'kit',
        unit_cost: Number(kitCostPerUnit.toFixed(2)), unit_price: Number(kitSellPerUnit.toFixed(2)),
      }]
    }
    const { data, error } = await supabase
      .from('job_materials')
      .insert(rows)
      .select('id, description, quantity, unit, unit_price')
    setAddingKit(false)
    setShowKitPicker(false)
    setAssemblyPrompt(null)
    if (error) { Alert.alert('Could not add kit', error.message); return }
    setOptimisticMaterials(prev => [...prev, ...((data as Material[] | null) ?? [])])
    await supabase.rpc('consume_price_list_stock', {
      p_company_id: companyId,
      p_lines: components.map(ki => ({ item_id: ki.price_list_items!.id, quantity: componentQty(ki, drivingQty) })),
    })
    refreshMaterials?.()
    hapticSuccess()
  }

  function pickKit(kit: Kit, mode: 'bundle' | 'split') {
    if (kit.is_assembly) { setAssemblyQtyText('1'); setAssemblyPrompt({ kit, mode }); return }
    void addKit(kit, mode)
  }

  async function addNote() {
    if (!noteText.trim()) return
    setSavingNote(true)
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('job_notes').insert({
      job_id: id,
      author_id: user?.id,
      body: noteText.trim(),
      // Explicit rather than relying on the column default, so a note is
      // never mistaken for a message if the default ever changes.
      kind: 'note',
    })
    setSavingNote(false)
    if (error) { Alert.alert('Error', error.message); return }
    setNoteText('')
    setShowAddNote(false)
    refreshNotes?.()
  }

  // Messages go through the API route rather than a direct Supabase insert
  // (which RLS would allow) because the server side also has to push the
  // other people on this job — see app/api/jobs/[id]/messages/route.ts.
  async function sendMessage() {
    if (!messageText.trim() || sendingMessage) return
    setSendingMessage(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Not signed in')
      const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
      const res = await fetch(`${apiBase}/api/jobs/${id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ body: messageText.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Could not send message')
      setMessageText('')
      refreshMessages?.()
    } catch (e) {
      Alert.alert('Could not send', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setSendingMessage(false)
    }
  }

  async function updateStatus(newStatus: string) {
    setUpdatingStatus(true)
    setShowStatusPicker(false)
    const { error } = await supabase.from('jobs').update({ status: newStatus }).eq('id', id)
    setUpdatingStatus(false)
    if (error) Alert.alert('Error', error.message)
    else refreshJob?.()
  }

  // Complete the job: optionally upload a customer signature, then set the job to
  // the company's terminal ("done") status. `signature` is a PNG data URL or 'EMPTY'.
  async function finishComplete(signature: string | null) {
    setCompleting(true)
    try {
      if (signature && signature !== 'EMPTY') {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error('Not signed in')
        const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
        const res = await fetch(`${apiBase}/api/storage/signature`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ jobId: id, dataBase64: signature }),
        })
        if (!res.ok) throw new Error((await res.json()).error ?? 'Could not save signature')
      }
      const doneKey = (statuses.find(s => s.is_terminal && s.key !== 'cancelled') ?? statuses.find(s => s.key === 'completed'))?.key
      if (doneKey) {
        const { error } = await supabase.from('jobs').update({ status: doneKey }).eq('id', id)
        if (error) throw new Error(error.message)
      }
      if (activeJob) await stopJob()
      refreshJob?.()
      setShowComplete(false)
      hapticSuccess()
      Alert.alert('Job completed', signature && signature !== 'EMPTY' ? 'Customer sign-off saved.' : 'Status set to complete.')
    } catch (e: any) {
      Alert.alert('Could not complete', e.message ?? 'Unknown error')
    } finally {
      setCompleting(false)
    }
  }

  function promptCompleteWithSignoff() {
    if ((photos ?? []).length === 0) {
      Alert.alert(
        'No photos yet',
        'Would you like to add photos before completing?',
        [
          { text: 'Add photos', onPress: promptPhotoSource },
          { text: 'Skip & continue', onPress: () => setShowComplete(true) },
          { text: 'Cancel', style: 'cancel' },
        ]
      )
    } else {
      setShowComplete(true)
    }
  }


  async function createInvoice(force = false) {
    const payload: Record<string, unknown> = { job_id: id, force }
    if (invMode === 'full') {
      payload.type = 'full'
    } else if (invMode === 'actuals') {
      payload.type = 'materials'
    } else if (invMode === 'progress') {
      const pct = parseFloat(invPct)
      if (!pct || pct <= 0 || pct > 100) { Alert.alert('Enter a percentage', 'Progress claims need a percentage between 1 and 100.'); return }
      payload.type = 'progress'
      payload.progress_pct = pct
    } else {
      payload.type = 'deposit'
      if (invDepositUnit === '$') {
        const amt = parseFloat(invAmount)
        if (!amt || amt <= 0) { Alert.alert('Enter an amount', 'Enter the deposit amount in dollars.'); return }
        payload.deposit_amount = amt
      } else {
        const pct = parseFloat(invAmount)
        if (!pct || pct <= 0 || pct > 100) { Alert.alert('Enter a percentage', 'Enter the deposit as a percentage of the quote (1–100).'); return }
        payload.progress_pct = pct
      }
    }
    setInvoicing(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')
      const res = await fetch(`${apiBase}/api/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(payload),
      })
      const inv = await res.json()
      // Job already billed in full: offer the existing invoice first, since
      // wanting to look at it is far more likely than wanting a second one.
      // "No" still allows a second invoice (variations / extra work).
      if (res.status === 409 && inv.alreadyFullyInvoiced) {
        setInvoicing(false)
        Alert.alert(
          'Already invoiced',
          `${inv.error}\n\nGo to that invoice?`,
          [
            { text: 'No, create another', onPress: () => createInvoice(true) },
            ...(inv.existingInvoice
              ? [{
                  text: 'Yes, go to invoice',
                  onPress: () => { setShowInvoice(false); router.push(`/invoices/${inv.existingInvoice.id}`) },
                }]
              : []),
          ]
        )
        return
      }
      if (res.status === 409 && inv.confirm) {
        setInvoicing(false)
        Alert.alert('Bill above the quote?', `${inv.error}\n\nBill above the quote (e.g. extra time or variations)?`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Bill anyway', style: 'destructive', onPress: () => createInvoice(true) },
        ])
        return
      }
      if (!res.ok) throw new Error(inv.error ?? 'Could not create invoice')

      // Billing the quoted total or the actuals means the work is finished, so
      // the job is completed too. A deposit or progress claim is mid-job, so it
      // deliberately leaves the status alone. Done only after the invoice
      // succeeds — a failed or cancelled invoice must not complete the job.
      if (invMode === 'full' || invMode === 'actuals') {
        const doneKey = (statuses.find(s => s.is_terminal && s.key !== 'cancelled') ?? statuses.find(s => s.key === 'completed'))?.key
        if (doneKey && job?.status !== doneKey) {
          const { error: statusErr } = await supabase.from('jobs').update({ status: doneKey }).eq('id', id)
          if (statusErr) Alert.alert('Invoice created', `The invoice was created, but the job status could not be updated: ${statusErr.message}`)
        }
        if (activeJob) await stopJob()
        refreshJob?.()
      }

      hapticSuccess()
      setShowInvoice(false)
      refreshInvoices?.()
      router.push(`/invoices/${inv.id}`)
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not create invoice')
    } finally {
      setInvoicing(false)
    }
  }

  const displayedMaterials = useMemo(() => {
    const synced = materials ?? []
    const syncedIds = new Set(synced.map(m => m.id))
    return [...synced, ...optimisticMaterials.filter(m => !syncedIds.has(m.id))]
  }, [materials, optimisticMaterials])
  const displayedMaterialsTotal = displayedMaterials.reduce((sum, m) => sum + m.quantity * m.unit_price, 0)

  // Financials: what's been invoiced vs paid on this job. Void invoices don't count.
  const liveInvoices = (jobInvoices ?? []).filter(i => i.status !== 'void')
  const invoicedTotal = liveInvoices.reduce((s, i) => s + (i.total ?? 0), 0)
  const paidTotal = liveInvoices.reduce((s, i) => s + (i.amount_paid ?? 0), 0)
  const outstandingTotal = invoicedTotal - paidTotal

  function formatTimeLogDuration(start: string, end: string | null, breakMin = 0) {
    if (!end) return 'In progress'
    const mins = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000) - breakMin)
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  }
  const totalLoggedHours = (jobTimesheets ?? []).reduce((sum, t) => {
    if (!t.ended_at) return sum
    const mins = (new Date(t.ended_at).getTime() - new Date(t.started_at).getTime()) / 60000 - (t.break_minutes ?? 0)
    return sum + Math.max(0, mins) / 60
  }, 0)

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#f97316" />
      </View>
    )
  }

  if (!job) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#6b7280' }}>Job not found</Text>
      </View>
    )
  }

  const otherStatuses = statuses.filter(s => s.key !== job.status)
  const current = resolveStatus(statuses, job.status)
  const doneStatus = statuses.find(s => s.is_terminal && s.key !== 'cancelled') ?? statuses.find(s => s.key === 'completed')
  const isDone = doneStatus ? job.status === doneStatus.key : false
  const canMarkupItems = companyMarkupEnabled && (role === 'owner' || role === 'admin')

  return (
    <View style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      <Stack.Screen options={{ title: job.job_number, headerTintColor: '#f97316' }} />
      {newMessageBanner && (
        <TouchableOpacity
          style={styles.newMessageBanner}
          activeOpacity={0.85}
          onPress={() => {
            setNewMessageBanner(false)
            scrollRef.current?.scrollTo({ y: messagesY.current, animated: true })
          }}
        >
          <Text style={styles.newMessageBannerText}>New message — tap to view</Text>
        </TouchableOpacity>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView ref={scrollRef} style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 260 }} keyboardShouldPersistTaps="handled">

        {/* Header card */}
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.jobNumber}>{job.job_number}</Text>
              <Text style={styles.title}>{job.title}</Text>
            </View>
            <TouchableOpacity
              style={[styles.statusBadge, { backgroundColor: current.hex + '20' }]}
              onPress={() => otherStatuses.length > 0 && setShowStatusPicker(true)}
              activeOpacity={otherStatuses.length > 0 ? 0.7 : 1}
            >
              {updatingStatus
                ? <ActivityIndicator size="small" color={current.hex} />
                : <Text style={[styles.statusText, { color: current.hex }]}>{current.label}</Text>
              }
            </TouchableOpacity>
          </View>

          {job.description && (
            <Text style={styles.description}>{job.description}</Text>
          )}

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Customer</Text>
            <Text style={styles.metaValue}>{job.customer_name ?? '—'}</Text>
          </View>
          {job.customer_phone && (
            <TouchableOpacity style={styles.metaRow} onPress={() => callPhone(job.customer_phone!)} activeOpacity={0.6}>
              <Text style={styles.metaLabel}>Phone</Text>
              <Text style={[styles.metaValue, styles.metaLink]}>{job.customer_phone}</Text>
            </TouchableOpacity>
          )}
          <View style={styles.metaRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.metaLabel}>Address</Text>
              <TouchableOpacity onPress={() => setShowChangeSite(true)}>
                <Text style={[styles.metaLabel, { color: '#f97316', fontWeight: '600' }]}>Change</Text>
              </TouchableOpacity>
            </View>
            {jobAddress ? (
              <TouchableOpacity onPress={openInMaps} activeOpacity={0.6}>
                <Text style={[styles.metaValue, styles.metaLink]}>{jobAddress}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.metaValue, { color: '#9ca3af', fontStyle: 'italic' }]}>Not set</Text>
            )}
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Created</Text>
            <Text style={styles.metaValue}>{formatDate(job.created_at)}</Text>
          </View>

          {/* Fully-invoiced lock banner — the DB trigger (migration
              20260815100000) is the real enforcement; this is discovery plus
              the owner/admin escape hatch. */}
          {lockStatus?.overridden ? (
            <View style={[styles.lockBanner, styles.lockBannerWarn]}>
              <Text style={styles.lockBannerText}>Unlocked by an admin — editable even though invoiced in full.</Text>
              {(role === 'owner' || role === 'admin') && (
                <TouchableOpacity onPress={() => toggleJobLock(false)} disabled={togglingLock}>
                  <Text style={styles.lockBannerAction}>{togglingLock ? '…' : 'Re-lock'}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : lockStatus?.locked ? (
            <View style={styles.lockBanner}>
              <Text style={styles.lockBannerText}>Invoiced in full — locked. Only messages can still be sent.</Text>
              {(role === 'owner' || role === 'admin') && (
                <TouchableOpacity onPress={() => toggleJobLock(true)} disabled={togglingLock}>
                  <Text style={styles.lockBannerAction}>{togglingLock ? '…' : 'Unlock'}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {/* Sign-off only applies while the job is still open, but Invoice stays
              available after completion — invoicing no longer changes status, so
              gating it on !isDone would strand anyone who signs off first. */}
          <View style={{ gap: 8, marginTop: 12 }}>
            {doneStatus && !isDone && (
              <TouchableOpacity style={styles.completeBtn} onPress={promptCompleteWithSignoff} activeOpacity={0.85}>
                <Text style={styles.completeBtnText}>✓ Complete &amp; get sign-off</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.completeBtn, { backgroundColor: '#f97316' }]}
              onPress={() => { hapticTap(); setShowInvoice(true) }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Create an invoice for this job"
            >
              <Text style={styles.completeBtnText}>Invoice</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Status stepper — visualises the lifecycle at a glance (finding #9) */}
        {statuses.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepperWrap} contentContainerStyle={{ paddingHorizontal: 4 }}>
            {statuses.map((st, i) => {
              const curIdx = statuses.findIndex(s => s.key === job.status)
              const state = i < curIdx ? 'done' : i === curIdx ? 'cur' : 'future'
              return (
                <View key={st.key} style={styles.step}>
                  {i > 0 && <View style={[styles.stepBar, state !== 'future' && { backgroundColor: colors.success }]} />}
                  <View style={[
                    styles.stepDot,
                    state === 'done' && { backgroundColor: colors.success },
                    state === 'cur' && { backgroundColor: statusHex(st.color) },
                  ]}>
                    <Text style={styles.stepDotText}>{state === 'done' ? '✓' : i + 1}</Text>
                  </View>
                  <Text style={[styles.stepLabel, state === 'cur' && { color: statusHex(st.color), fontWeight: '800' }]} numberOfLines={1}>{st.label}</Text>
                </View>
              )
            })}
          </ScrollView>
        )}

        {/* Quick actions — one-handed, on-site (brief §9) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickWrap} contentContainerStyle={{ paddingHorizontal: 4, gap: 9 }}>
          <TouchableOpacity
            style={[styles.qbtn, styles.qbtnHot]}
            onPress={() => { hapticTap(); router.push(`/on-my-way?jobId=${id}`) }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="On my way — send ETA to customer"
          >
            <Icon name="car" size={19} color={colors.brandDark} /><Text style={[styles.qbtnLabel, { color: colors.brandDark }]}>On my way</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); openInMaps() }}
            disabled={!jobAddress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Navigate to job site"
          >
            <Icon name="navigation" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Navigate</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); job.customer_phone && callPhone(job.customer_phone) }}
            disabled={!job.customer_phone}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Call customer"
          >
            <Icon name="phone" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            disabled={!job.customer_id}
            onPress={() => { hapticTap(); job.customer_id && router.push(`/messages/${encodeURIComponent(`sms:${job.customer_id}`)}`) }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Message customer"
          >
            <Icon name="message-square" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Message</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); promptPhotoSource() }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Add photo"
          >
            <Icon name="camera" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); scrollRef.current?.scrollTo({ y: formsY, animated: true }) }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Jump to forms"
          >
            <Icon name="clipboard-list" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Forms</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); setShowInvoice(true) }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Invoice this job"
          >
            <Icon name="dollar-sign" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Invoice</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.qbtn}
            onPress={() => { hapticTap(); setShowScheduleVisit(true) }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Schedule a visit for this job"
          >
            <Icon name="calendar" size={19} color={colors.ink} /><Text style={styles.qbtnLabel}>Schedule</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Materials / line items — directly above Forms */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Materials</Text>
          {isDone && (
            <Text style={styles.emptyText}>Job completed — materials are locked. Reopen the job to change them.</Text>
          )}
          {!isDone && (
          <View style={styles.materialAddBox}>
            <PriceListDescriptionInput
              value={materialLine.description}
              items={priceItems ?? []}
              onChangeText={value => setMaterialLine(line => ({ ...line, description: value, price_list_item_id: null }))}
              onPick={item => setMaterialLine(line => ({
                ...line,
                price_list_item_id: item.id,
                description: item.name,
                unit: item.unit || 'ea',
                unit_cost: String(Number(item.cost_price) || 0),
                unit_price: String(Number(item.sell_price) || 0),
              }))}
              inputStyle={[styles.input, { marginBottom: 0 }]}
              containerStyle={{ marginBottom: 8 }}
              placeholder="Description"
              scrollViewRef={scrollRef}
            />
            <View style={styles.materialInputsRow}>
              <TextInput
                ref={materialQtyRef}
                style={[styles.input, styles.materialSmallInput]}
                value={materialLine.quantity}
                onChangeText={value => setMaterialLine(line => ({ ...line, quantity: value }))}
                placeholder="Qty"
                placeholderTextColor="#6b7280"
                keyboardType="decimal-pad"
                onFocus={() => focusField(materialQtyRef)}
              />
              <TextInput
                ref={materialUnitRef}
                style={[styles.input, styles.materialSmallInput]}
                value={materialLine.unit}
                onChangeText={value => setMaterialLine(line => ({ ...line, unit: value }))}
                placeholder="Unit"
                placeholderTextColor="#6b7280"
                onFocus={() => focusField(materialUnitRef)}
              />
              <TextInput
                ref={materialPriceRef}
                style={[styles.input, { flex: 1.4 }]}
                value={materialLine.unit_price}
                onChangeText={value => setMaterialLine(line => ({ ...line, unit_price: value }))}
                placeholder="Unit price"
                placeholderTextColor="#6b7280"
                keyboardType="decimal-pad"
                onFocus={() => focusField(materialPriceRef)}
              />
            </View>
            {canMarkupItems && (
              <View style={styles.materialInputsRow}>
                <TextInput
                  ref={materialCostRef}
                  style={[styles.input, { flex: 1.4 }]}
                  value={materialLine.unit_cost}
                  onChangeText={setMaterialCost}
                  placeholder="Cost"
                  placeholderTextColor="#6b7280"
                  keyboardType="decimal-pad"
                  onFocus={() => focusField(materialCostRef)}
                />
                <TextInput
                  ref={materialMarkupRef}
                  style={[styles.input, { flex: 1.4 }]}
                  value={materialLine.markup_pct}
                  onChangeText={setMaterialMarkup}
                  placeholder="Markup %"
                  placeholderTextColor="#6b7280"
                  keyboardType="decimal-pad"
                  onFocus={() => focusField(materialMarkupRef)}
                />
              </View>
            )}
            <View style={styles.materialActions}>
              <TouchableOpacity
                style={[styles.saveNoteBtn, (!materialLine.description.trim() || savingMaterial) && { opacity: 0.5 }]}
                onPress={addMaterial}
                disabled={!materialLine.description.trim() || savingMaterial}
              >
                {savingMaterial ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveNoteBtnText}>{editingMaterialId ? 'Save' : 'Add item'}</Text>}
              </TouchableOpacity>
              {editingMaterialId ? (
                <TouchableOpacity onPress={cancelEditMaterial}>
                  <Text style={styles.addLink}>Cancel</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => setMaterialLine({ price_list_item_id: null, description: 'Sundries', quantity: '1', unit: 'item', unit_cost: '0', unit_price: '0', markup_pct: '' })}>
                  <Text style={styles.addLink}>Add sundry</Text>
                </TouchableOpacity>
              )}
              {kits.length > 0 && !editingMaterialId && (
                <TouchableOpacity onPress={() => { hapticTap(); setShowKitPicker(true) }}>
                  <Text style={styles.addLink}>Add kit</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          )}
          {displayedMaterials.length === 0 ? (
            <Text style={styles.emptyText}>No materials yet</Text>
          ) : (
            <>
              {displayedMaterials.map(m => (
              <View key={m.id} style={styles.materialRow}>
                <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={isDone ? undefined : () => editMaterial(m)} activeOpacity={isDone ? 1 : 0.6}>
                  <Text style={styles.materialDesc} numberOfLines={1}>{m.description}{canMarkupItems && m.markup_pct != null ? ` (+${m.markup_pct}%)` : ''}</Text>
                  <Text style={styles.materialQty}>{m.quantity}{m.unit ? ` ${m.unit}` : ''}</Text>
                  <Text style={styles.materialPrice}>${(m.quantity * m.unit_price).toFixed(2)}</Text>
                </TouchableOpacity>
                {!isDone && (
                  <TouchableOpacity onPress={() => deleteMaterial(m)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel={`Delete material ${m.description}`}>
                    <Icon name="trash-2" size={15} color="#ef4444" />
                  </TouchableOpacity>
                )}
              </View>
              ))}
              <View style={styles.materialTotal}>
                <Text style={styles.materialTotalLabel}>Total</Text>
                <Text style={styles.materialTotalValue}>${displayedMaterialsTotal.toFixed(2)}</Text>
              </View>
            </>
          )}
        </View>

        {/* Financials — invoices raised against this job, with balance owing */}
        {liveInvoices.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Financials</Text>
            {liveInvoices.map(inv => {
              const owing = (inv.total ?? 0) - (inv.amount_paid ?? 0)
              return (
                <TouchableOpacity
                  key={inv.id}
                  style={styles.materialRow}
                  onPress={() => router.push(`/invoices/${inv.id}`)}
                  activeOpacity={0.6}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.materialDesc} numberOfLines={1}>{inv.invoice_number}</Text>
                    <Text style={[styles.emptyText, { marginTop: 2 }]}>
                      {inv.status.replace('_', ' ')}{owing > 0.01 ? ` · $${owing.toFixed(2)} owing` : ''}
                    </Text>
                  </View>
                  <Text style={styles.materialPrice}>${(inv.total ?? 0).toFixed(2)}</Text>
                </TouchableOpacity>
              )
            })}
            <View style={styles.materialTotal}>
              <Text style={styles.materialTotalLabel}>Invoiced</Text>
              <Text style={styles.materialTotalValue}>${invoicedTotal.toFixed(2)}</Text>
            </View>
            <View style={styles.materialTotal}>
              <Text style={styles.materialTotalLabel}>Paid</Text>
              <Text style={[styles.materialTotalValue, { color: '#22c55e' }]}>${paidTotal.toFixed(2)}</Text>
            </View>
            {outstandingTotal > 0.01 && (
              <View style={styles.materialTotal}>
                <Text style={styles.materialTotalLabel}>Balance owing</Text>
                <Text style={[styles.materialTotalValue, { color: '#ef4444' }]}>${outstandingTotal.toFixed(2)}</Text>
              </View>
            )}
          </View>
        )}

        {/* Time Logged — tap an entry to fix the job, times, or a missed stop.
            "+ Add" opens the same modal in create mode (entry.id === null) for
            a manual backdated entry — e.g. forgot to clock in, or worked
            off-app. */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Time Logged</Text>
            <TouchableOpacity onPress={() => setEditingTimeEntry({
              id: null, job_id: id ?? null, job_number: job?.job_number ?? '', job_title: job?.title ?? '',
              started_at: new Date().toISOString(), ended_at: null, break_minutes: 0, notes: null,
            })}>
              <Text style={styles.addLink}>+ Add</Text>
            </TouchableOpacity>
          </View>
          {(jobTimesheets ?? []).length === 0 ? (
            <Text style={styles.emptyText}>No time logged yet</Text>
          ) : (
            <>
              {jobTimesheets!.map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={styles.materialRow}
                  onPress={() => setEditingTimeEntry({
                    id: t.id, job_id: t.job_id, job_number: job?.job_number ?? '', job_title: job?.title ?? '',
                    started_at: t.started_at, ended_at: t.ended_at, break_minutes: t.break_minutes, notes: t.notes,
                  })}
                  activeOpacity={0.6}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.materialDesc} numberOfLines={1}>{formatDateTime(t.started_at)}</Text>
                    {t.notes ? <Text style={[styles.emptyText, { marginTop: 2 }]} numberOfLines={1}>{t.notes}</Text> : null}
                  </View>
                  <Text style={[styles.materialPrice, !t.ended_at && { color: '#22c55e' }]}>
                    {formatTimeLogDuration(t.started_at, t.ended_at, t.break_minutes)}
                  </Text>
                </TouchableOpacity>
              ))}
              <View style={styles.materialTotal}>
                <Text style={styles.materialTotalLabel}>Total</Text>
                <Text style={styles.materialTotalValue}>{totalLoggedHours.toFixed(1)}h</Text>
              </View>
            </>
          )}
        </View>

        {/* Forms — the app's namesake, finally on the job screen */}
        <View style={styles.section} onLayout={e => setFormsY(e.nativeEvent.layout.y)}>
          <Text style={styles.sectionTitle}>Forms</Text>
          {(formTemplates ?? []).length === 0 && <Text style={styles.emptyText}>No form templates yet</Text>}
          {(formTemplates ?? []).map(t => {
            const sub = submissionFor(t.id)
            return (
              <TouchableOpacity key={t.id} style={styles.formRow} onPress={() => openForm(t)} activeOpacity={0.6}>
                <Icon name="clipboard-list" size={16} color={colors.mut} />
                <Text style={styles.formRowLabel} numberOfLines={1}>{t.name}</Text>
                <View style={[styles.formStatus, sub ? styles.formStatusDone : styles.formStatusTodo]}>
                  <Text style={[styles.formStatusText, { color: sub ? '#15803d' : colors.brandDark }]}>{sub ? 'Submitted' : 'To do'}</Text>
                </View>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Visits */}
        {(visits ?? []).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Visits</Text>
            {visits!.map(v => (
              <View key={v.id} style={styles.visitRow}>
                <View style={[styles.dot, { backgroundColor: VISIT_STATUS_COLOR[v.status] ?? '#9ca3af' }]} />
                <Text style={styles.visitText}>{formatDateTime(v.scheduled_start)}</Text>
                <View style={[styles.minibadge, { backgroundColor: (VISIT_STATUS_COLOR[v.status] ?? '#9ca3af') + '20' }]}>
                  <Text style={[styles.minibadgeText, { color: VISIT_STATUS_COLOR[v.status] ?? '#9ca3af' }]}>
                    {v.status.replace('_', ' ')}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Photos */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Photos</Text>
            <TouchableOpacity onPress={promptPhotoSource} disabled={uploadingPhoto}>
              <Text style={styles.addLink}>{uploadingPhoto ? 'Uploading…' : '+ Add'}</Text>
            </TouchableOpacity>
          </View>
          {(photos ?? []).length === 0 && !uploadingPhoto && (
            <Text style={styles.emptyText}>No photos yet</Text>
          )}
          {uploadingPhoto && (
            <ActivityIndicator color="#f97316" style={{ marginVertical: 8 }} />
          )}
          <View style={styles.photoGrid}>
            {(photos ?? []).map(p => (
              <View key={p.id} style={styles.photoThumb}>
                {photoUrls[p.id]
                  ? <Image source={{ uri: photoUrls[p.id] }} style={styles.photoImg} />
                  : <View style={[styles.photoImg, { backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' }]}>
                      <ActivityIndicator size="small" color="#d1d5db" />
                    </View>
                }
              </View>
            ))}
          </View>
        </View>

        {/* Messages — the admin↔technician thread for this job. Distinct from
            Notes below: notes are the durable job record and print on the job
            sheet, messages are the conversation and deliberately don't. */}
        <View style={styles.section} onLayout={e => { messagesY.current = e.nativeEvent.layout.y }}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Messages</Text>
          </View>

          {(messages ?? []).length === 0 && (
            <Text style={styles.emptyText}>No messages yet</Text>
          )}
          {(messages ?? []).map(m => {
            const mine = m.author_id === userId
            return (
              <View key={m.id} style={[styles.msgRow, mine ? styles.msgRowMine : styles.msgRowTheirs]}>
                <View style={[styles.msgBubble, mine ? styles.msgBubbleMine : styles.msgBubbleTheirs]}>
                  <Text style={mine ? styles.msgBodyMine : styles.msgBody}>{m.body}</Text>
                  <Text style={mine ? styles.msgMetaMine : styles.msgMeta}>{formatDateTime(m.created_at)}</Text>
                </View>
              </View>
            )
          })}

          <View style={styles.msgComposer}>
            <TextInput
              style={styles.msgInput}
              multiline
              placeholder="Message the team…"
              placeholderTextColor="#9ca3af"
              value={messageText}
              onChangeText={setMessageText}
              maxLength={2000}
            />
            <TouchableOpacity
              style={[styles.saveNoteBtn, (!messageText.trim() || sendingMessage) && { opacity: 0.5 }]}
              onPress={sendMessage}
              disabled={!messageText.trim() || sendingMessage}
            >
              <Text style={styles.saveNoteBtnText}>{sendingMessage ? 'Sending…' : 'Send'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Site diary — one entry per day, upserted rather than appended */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Site diary</Text>
            <TouchableOpacity onPress={openDiaryForm}>
              <Text style={styles.addLink}>{todaysDiaryEntry ? 'Edit today' : '+ Log today'}</Text>
            </TouchableOpacity>
          </View>

          {showDiaryForm && (
            <View style={styles.addNoteBox}>
              <TextInput
                style={[styles.noteInput, { marginBottom: 8 }]}
                multiline
                placeholder="Progress today…"
                placeholderTextColor="#6b7280"
                value={diaryForm.notes}
                onChangeText={v => setDiaryForm(f => ({ ...f, notes: v }))}
                autoFocus
              />
              <TextInput
                style={[styles.input, { marginBottom: 8 }]}
                placeholder="Crew on site"
                placeholderTextColor="#6b7280"
                value={diaryForm.crew_on_site}
                onChangeText={v => setDiaryForm(f => ({ ...f, crew_on_site: v }))}
              />
              <TextInput
                style={[styles.input, { marginBottom: 8 }]}
                placeholder="Weather (e.g. Fine, mild)"
                placeholderTextColor="#6b7280"
                value={diaryForm.weather}
                onChangeText={v => setDiaryForm(f => ({ ...f, weather: v }))}
              />
              <TextInput
                style={styles.input}
                placeholder="Delays (optional)"
                placeholderTextColor="#6b7280"
                value={diaryForm.delays}
                onChangeText={v => setDiaryForm(f => ({ ...f, delays: v }))}
              />
              <View style={styles.addNoteActions}>
                <TouchableOpacity onPress={() => setShowDiaryForm(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveNoteBtn, savingDiary && { opacity: 0.5 }]}
                  onPress={saveDiaryEntry}
                  disabled={savingDiary}
                >
                  <Text style={styles.saveNoteBtnText}>{savingDiary ? 'Saving…' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {(diaryEntries ?? []).length === 0 && !showDiaryForm && (
            <Text style={styles.emptyText}>No diary entries yet</Text>
          )}
          {(diaryEntries ?? []).map(entry => (
            <View key={entry.id} style={styles.noteCard}>
              <Text style={styles.noteMeta}>{formatDate(`${entry.entry_date}T00:00:00`)}</Text>
              {entry.notes ? <Text style={styles.noteBody}>{entry.notes}</Text> : null}
              {(entry.crew_on_site || entry.weather || entry.delays) && (
                <Text style={[styles.noteMeta, { marginTop: 4 }]}>
                  {[
                    entry.crew_on_site ? `Crew: ${entry.crew_on_site}` : null,
                    entry.weather ? `Weather: ${entry.weather}` : null,
                    entry.delays ? `Delays: ${entry.delays}` : null,
                  ].filter(Boolean).join(' · ')}
                </Text>
              )}
            </View>
          ))}
        </View>

        {/* Notes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <TouchableOpacity onPress={() => setShowAddNote(true)}>
              <Text style={styles.addLink}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {showAddNote && (
            <View style={styles.addNoteBox}>
              <TextInput
                ref={noteInputRef}
                style={styles.noteInput}
                multiline
                placeholder="Write a note…"
                placeholderTextColor="#6b7280"
                value={noteText}
                onChangeText={setNoteText}
                autoFocus
                onFocus={() => focusField(noteInputRef)}
              />
              <View style={styles.addNoteActions}>
                <TouchableOpacity onPress={() => setShowAddNote(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveNoteBtn, (!noteText.trim() || savingNote) && { opacity: 0.5 }]}
                  onPress={addNote}
                  disabled={!noteText.trim() || savingNote}
                >
                  <Text style={styles.saveNoteBtnText}>{savingNote ? 'Saving…' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {(notes ?? []).length === 0 && !showAddNote && (
            <Text style={styles.emptyText}>No notes yet</Text>
          )}
          {(notes ?? []).map(note => (
            <View key={note.id} style={styles.noteCard}>
              <Text style={styles.noteBody}>{note.body}</Text>
              <Text style={styles.noteMeta}>
                {formatDateTime(note.created_at)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Fixed bottom timer button */}
      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.bigTimerBtn, activeJob ? styles.bigTimerBtnStop : styles.bigTimerBtnStart]}
          onPress={activeJob ? stopJob : startJob}
          disabled={togglingTimer}
          activeOpacity={0.85}
        >
          {togglingTimer
            ? <ActivityIndicator color="#fff" size="large" />
            : <>
                <Icon name={activeJob ? 'square' : 'play'} size={28} color="#fff" />
                <View>
                  <Text style={styles.bigTimerLabel}>
                    {activeJob ? 'Stop Job Timer' : 'Start Job Timer'}
                  </Text>
                  {activeJob && elapsed ? (
                    <Text style={styles.bigTimerElapsed}>{elapsed} elapsed</Text>
                  ) : null}
                </View>
              </>
          }
        </TouchableOpacity>
      </SafeAreaView>

      {/* Complete job + customer signature modal */}
      <Modal visible={showComplete} transparent animationType="slide" onRequestClose={() => !completing && setShowComplete(false)}>
        <View style={styles.completeOverlay}>
          <SafeAreaView edges={['top', 'bottom']} style={styles.completeSheet}>
            <View style={styles.completeHeader}>
              <View style={{ flex: 1 }}>
                {companyLogoUrl ? <Image source={{ uri: companyLogoUrl }} style={styles.signoffLogo} resizeMode="contain" /> : null}
                {!companyLogoUrl && companyName ? <Text style={styles.signoffCompany}>{companyName}</Text> : null}
                <Text style={styles.completeTitle}>Customer sign-off</Text>
              </View>
              <TouchableOpacity onPress={() => !completing && setShowComplete(false)} disabled={completing}>
                <Text style={styles.completeClose}>Cancel</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.completeHint}>Ask the customer to sign below to confirm the work is complete. Leave blank to complete without a signature.</Text>
            <Text style={styles.signatureLabel}>Customer Signature</Text>
            <View style={styles.signatureBox}>
              <WebView
                originWhitelist={['*']}
                source={{ html: SIGNATURE_HTML }}
                style={{ flex: 1, backgroundColor: 'transparent' }}
                scrollEnabled={false}
                onMessage={e => finishComplete(e.nativeEvent.data)}
              />
            </View>
            {completing && (
              <View style={styles.completeBusy}>
                <ActivityIndicator color="#22c55e" />
                <Text style={styles.completeBusyText}>Completing…</Text>
              </View>
            )}
          </SafeAreaView>
        </View>
      </Modal>

      {/* Status picker modal */}
      <Modal visible={showStatusPicker} transparent animationType="fade" onRequestClose={() => setShowStatusPicker(false)}>
        <TouchableOpacity style={styles.overlay} onPress={() => setShowStatusPicker(false)} activeOpacity={1}>
          <View style={styles.picker}>
            <Text style={styles.pickerTitle}>Update Status</Text>
            {otherStatuses.map(s => (
              <TouchableOpacity key={s.key} style={styles.pickerRow} onPress={() => updateStatus(s.key)}>
                <View style={[styles.dot, { backgroundColor: statusHex(s.color) }]} />
                <Text style={styles.pickerLabel}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={showKitPicker} transparent animationType="fade" onRequestClose={() => !addingKit && setShowKitPicker(false)}>
        <TouchableOpacity style={styles.overlay} onPress={() => !addingKit && (assemblyPrompt ? setAssemblyPrompt(null) : setShowKitPicker(false))} activeOpacity={1}>
          <View style={styles.picker}>
            {assemblyPrompt ? (
              <>
                <Text style={styles.pickerTitle}>{assemblyPrompt.kit.name}</Text>
                <Text style={styles.kitMeta}>How many {assemblyPrompt.kit.assembly_unit || 'units'}?</Text>
                <TextInput
                  style={[styles.input, { marginTop: 10, marginBottom: 12 }]}
                  value={assemblyQtyText}
                  onChangeText={setAssemblyQtyText}
                  keyboardType="decimal-pad"
                  autoFocus
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => setAssemblyPrompt(null)}>
                    <Text style={[styles.kitBtnText, styles.kitBtnTextAlt, { textAlign: 'center' }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.kitBtn, { flex: 1 }]}
                    disabled={addingKit || !(parseFloat(assemblyQtyText) > 0)}
                    onPress={() => addKit(assemblyPrompt.kit, assemblyPrompt.mode, parseFloat(assemblyQtyText) || 1)}
                  >
                    <Text style={styles.kitBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.pickerTitle}>Add kit</Text>
                {kits.map(kit => (
                  <View key={kit.id} style={styles.kitRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerLabel} numberOfLines={1}>{kit.name}</Text>
                      <Text style={styles.kitMeta}>{kit.is_assembly ? `per ${kit.assembly_unit || 'unit'} · ` : ''}{kit.kit_items.length} item{kit.kit_items.length === 1 ? '' : 's'}</Text>
                    </View>
                    <TouchableOpacity style={styles.kitBtn} disabled={addingKit} onPress={() => pickKit(kit, 'bundle')}>
                      <Text style={styles.kitBtnText}>Bundle</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.kitBtn, styles.kitBtnAlt]} disabled={addingKit} onPress={() => pickKit(kit, 'split')}>
                      <Text style={[styles.kitBtnText, styles.kitBtnTextAlt]}>Split</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Invoice sheet — full / deposit / progress claim */}
      <Modal visible={showInvoice} transparent animationType="fade" onRequestClose={() => !invoicing && setShowInvoice(false)}>
        <TouchableOpacity style={styles.overlay} onPress={() => !invoicing && setShowInvoice(false)} activeOpacity={1}>
          <TouchableOpacity activeOpacity={1} style={styles.picker}>
            <Text style={styles.pickerTitle}>Invoice this job</Text>
            <View style={styles.invModeRow}>
              {([['full', 'Quoted'], ['actuals', 'Actuals'], ['deposit', 'Deposit'], ['progress', 'Progress']] as const).map(([mode, label]) => (
                <TouchableOpacity
                  key={mode}
                  style={[styles.invModeBtn, invMode === mode && styles.invModeBtnActive]}
                  onPress={() => setInvMode(mode)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} invoice`}
                >
                  <Text style={[styles.invModeText, invMode === mode && styles.invModeTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {invMode === 'full' && (
              <Text style={styles.invHint}>Bills the full quoted amount — or the remaining balance if you've already invoiced a deposit or progress claim.</Text>
            )}
            {invMode === 'actuals' && (
              <Text style={styles.invHint}>Bills exactly what's logged in Materials &amp; parts above — for jobs with no quote, or where you bill by actuals.</Text>
            )}
            {invMode === 'deposit' && (
              <>
                <Text style={styles.invHint}>Up-front payment before work starts.</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={styles.invUnitRow}>
                    {(['$', '%'] as const).map(u => (
                      <TouchableOpacity
                        key={u}
                        style={[styles.invUnitBtn, invDepositUnit === u && styles.invModeBtnActive]}
                        onPress={() => setInvDepositUnit(u)}
                        accessibilityRole="button"
                        accessibilityLabel={u === '$' ? 'Fixed dollar deposit' : 'Percentage of quote deposit'}
                      >
                        <Text style={[styles.invModeText, invDepositUnit === u && styles.invModeTextActive]}>{u}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={[styles.invInput, { flex: 1 }]}
                    value={invAmount}
                    onChangeText={setInvAmount}
                    placeholder={invDepositUnit === '$' ? 'Deposit amount' : '% of quoted total'}
                    placeholderTextColor="#6b7280"
                    keyboardType="decimal-pad"
                  />
                </View>
              </>
            )}
            {invMode === 'progress' && (
              <>
                <Text style={styles.invHint}>Bill a percentage of the quoted total as this stage completes.</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
                  {['25', '50', '75'].map(p => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.invChip, invPct === p && styles.invModeBtnActive]}
                      onPress={() => setInvPct(p)}
                      accessibilityRole="button"
                      accessibilityLabel={`${p} percent`}
                    >
                      <Text style={[styles.invModeText, invPct === p && styles.invModeTextActive]}>{p}%</Text>
                    </TouchableOpacity>
                  ))}
                  <TextInput
                    style={[styles.invInput, { flex: 1 }]}
                    value={invPct}
                    onChangeText={setInvPct}
                    placeholder="%"
                    placeholderTextColor="#6b7280"
                    keyboardType="decimal-pad"
                  />
                </View>
              </>
            )}
            <TouchableOpacity
              style={[styles.invCreateBtn, invoicing && { opacity: 0.6 }]}
              onPress={() => createInvoice()}
              disabled={invoicing}
              accessibilityRole="button"
              accessibilityLabel="Create invoice"
            >
              {invoicing ? <ActivityIndicator color="#fff" /> : <Text style={styles.invCreateText}>Create invoice</Text>}
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <TimeEntryEditModal
        entry={editingTimeEntry}
        jobs={pickerJobs ?? []}
        companyId={companyId}
        onClose={() => setEditingTimeEntry(null)}
        onSaved={() => { setEditingTimeEntry(null); refreshTimesheets?.() }}
      />

      {job && (
        <ScheduleVisitModal
          visible={showScheduleVisit}
          initialDate={new Date().toISOString().slice(0, 10)}
          presetJob={{ id: job.id, job_number: job.job_number, title: job.title }}
          onClose={() => setShowScheduleVisit(false)}
          onSaved={() => { setShowScheduleVisit(false); refreshVisits?.(); refreshJob?.() }}
        />
      )}

      {job && (
        <ChangeSiteModal
          visible={showChangeSite}
          jobId={job.id}
          customerId={job.customer_id}
          currentSiteId={job.site_id}
          onClose={() => setShowChangeSite(false)}
          onSaved={() => { setShowChangeSite(false); refreshJob?.() }}
        />
      )}

      {/* Fill form modal */}
      <Modal visible={!!fillTemplate} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => !savingForm && setFillTemplate(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={styles.formModalHeader}>
            <Text style={styles.completeTitle} numberOfLines={1}>{fillTemplate?.name}</Text>
            <TouchableOpacity onPress={() => setFillTemplate(null)} disabled={savingForm}>
              <Text style={styles.completeClose}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {(() => {
              let fields: FormField[] = []
              try { fields = fillTemplate ? JSON.parse(fillTemplate.fields || '[]') : [] } catch { fields = [] }
              return fields.map(f => (
                <View key={f.id}>
                  <Text style={styles.fieldLabel}>{f.label}{f.required ? ' *' : ''}</Text>
                  {f.type === 'checkbox' ? (
                    <TouchableOpacity
                      style={[styles.checkboxRow, fillAnswers[f.id] === 'yes' && styles.checkboxRowOn]}
                      onPress={() => setFillAnswers(a => ({ ...a, [f.id]: a[f.id] === 'yes' ? 'no' : 'yes' }))}
                    >
                      <Text style={styles.checkboxText}>{fillAnswers[f.id] === 'yes' ? '☑ Yes' : '☐ No'}</Text>
                    </TouchableOpacity>
                  ) : f.type === 'select' ? (
                    <View style={styles.chips}>
                      {(f.options ?? []).map(opt => (
                        <TouchableOpacity
                          key={opt}
                          style={[styles.selectChip, fillAnswers[f.id] === opt && styles.selectChipOn]}
                          onPress={() => setFillAnswers(a => ({ ...a, [f.id]: opt }))}
                        >
                          <Text style={[styles.selectChipText, fillAnswers[f.id] === opt && { color: '#fff' }]}>{opt}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : f.type === 'signature' || f.type === 'photo' ? (
                    <Text style={styles.unsupportedField}>Not supported on mobile yet — fill this one from the web app.</Text>
                  ) : (
                    <TextInput
                      style={[styles.input, f.type === 'textarea' && { minHeight: 80, textAlignVertical: 'top' }]}
                      value={fillAnswers[f.id] ?? ''}
                      onChangeText={v => setFillAnswers(a => ({ ...a, [f.id]: v }))}
                      placeholder={f.type === 'date' ? 'YYYY-MM-DD' : ''}
                      keyboardType={f.type === 'number' ? 'numeric' : 'default'}
                      multiline={f.type === 'textarea'}
                    />
                  )}
                </View>
              ))
            })()}
          </ScrollView>
          <View style={{ padding: 16 }}>
            <TouchableOpacity style={[styles.completeBtn, savingForm && { opacity: 0.6 }]} onPress={saveForm} disabled={savingForm} activeOpacity={0.85}>
              {savingForm ? <ActivityIndicator color="#fff" /> : <Text style={styles.completeBtnText}>Save &amp; submit</Text>}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  stepperWrap: { marginBottom: 14 },
  step: { alignItems: 'center', width: 62, position: 'relative' },
  stepBar: { position: 'absolute', top: 12, left: -31, width: 62, height: 3, backgroundColor: colors.line, zIndex: 1 },
  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center', marginBottom: 4, zIndex: 2 },
  stepDotText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  stepLabel: { fontSize: 9, color: colors.mut, textAlign: 'center' },
  quickWrap: { marginBottom: 14 },
  qbtn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', gap: 5, minWidth: 70 },
  qbtnHot: { backgroundColor: colors.brandBg, borderColor: colors.brandBorder },
  qbtnIcon: { fontSize: 19 },
  qbtnLabel: { fontSize: 11.5, fontWeight: '700', color: colors.ink },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: '#f9fafb' },
  formRowIcon: { fontSize: 16 },
  formRowLabel: { flex: 1, fontSize: 13.5, color: colors.ink },
  formStatus: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  formStatusTodo: { backgroundColor: colors.brandBg },
  formStatusDone: { backgroundColor: colors.successBg },
  formStatusText: { fontSize: 11, fontWeight: '700' },
  formModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: colors.sub, marginBottom: 6 },
  checkboxRow: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 13 },
  checkboxRowOn: { backgroundColor: colors.successBg, borderColor: colors.success },
  checkboxText: { fontSize: 15, color: colors.ink, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  selectChip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9 },
  selectChipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  selectChipText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  unsupportedField: { fontSize: 12, color: colors.mut, fontStyle: 'italic' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.ink },
  container: { flex: 1, backgroundColor: '#f9fafb' },
  headerCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  jobNumber: { fontSize: 12, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5, marginBottom: 2 },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  statusBadge: { borderRadius: 100, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start', minWidth: 80, alignItems: 'center' },
  statusText: { fontSize: 12, fontWeight: '700' },
  description: { fontSize: 14, color: '#6b7280', lineHeight: 20, marginBottom: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f9fafb' },
  metaLabel: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  metaValue: { fontSize: 13, color: '#374151', fontWeight: '500', flex: 1, textAlign: 'right' },
  metaLink: { color: '#f97316', textDecorationLine: 'underline' },
  section: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 },
  addLink: { fontSize: 14, color: '#f97316', fontWeight: '600' },
  visitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f9fafb' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  visitText: { flex: 1, fontSize: 14, color: '#374151' },
  minibadge: { borderRadius: 100, paddingHorizontal: 7, paddingVertical: 2 },
  minibadgeText: { fontSize: 11, fontWeight: '600' },
  materialAddBox: { backgroundColor: colors.brandBg, borderWidth: 1, borderColor: colors.brandBorder, borderRadius: radius.md, padding: 12, marginBottom: 10 },
  materialInputsRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  materialSmallInput: { flex: 0.8 },
  materialActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  materialRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: 1, borderTopColor: '#f9fafb', gap: 8 },
  materialDesc: { flex: 1, fontSize: 14, color: '#374151' },
  materialQty: { fontSize: 13, color: '#6b7280', minWidth: 40, textAlign: 'right' },
  materialPrice: { fontSize: 14, fontWeight: '600', color: '#111827', minWidth: 64, textAlign: 'right' },
  materialTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, marginTop: 4, borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  materialTotalLabel: { fontSize: 14, fontWeight: '700', color: '#374151' },
  materialTotalValue: { fontSize: 14, fontWeight: '700', color: '#111827' },
  addNoteBox: { backgroundColor: '#f9fafb', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  noteInput: { fontSize: 15, color: '#111827', minHeight: 80, textAlignVertical: 'top' },
  addNoteActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 8 },
  cancelText: { fontSize: 15, color: '#6b7280', paddingVertical: 4 },
  saveNoteBtn: { backgroundColor: '#f97316', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 6 },
  saveNoteBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  lockBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: '#f3f4f6', borderRadius: 10, padding: 10, marginTop: 10 },
  lockBannerWarn: { backgroundColor: '#fffbeb' },
  lockBannerText: { flex: 1, fontSize: 12.5, color: '#4b5563' },
  lockBannerAction: { fontSize: 13, fontWeight: '600', color: '#f97316' },
  msgRow: { flexDirection: 'row', marginBottom: 8 },
  msgRowMine: { justifyContent: 'flex-end' },
  msgRowTheirs: { justifyContent: 'flex-start' },
  msgBubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  msgBubbleMine: { backgroundColor: '#f97316', borderBottomRightRadius: 4 },
  msgBubbleTheirs: { backgroundColor: '#f3f4f6', borderBottomLeftRadius: 4 },
  msgBody: { fontSize: 14, color: '#374151', lineHeight: 20 },
  msgBodyMine: { fontSize: 14, color: '#fff', lineHeight: 20 },
  msgMeta: { fontSize: 11, color: '#6b7280', marginTop: 3 },
  msgMetaMine: { fontSize: 11, color: '#ffedd5', marginTop: 3 },
  msgComposer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 10 },
  msgInput: { flex: 1, fontSize: 15, color: '#111827', backgroundColor: '#f9fafb', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', paddingHorizontal: 12, paddingVertical: 8, maxHeight: 100 },
  newMessageBanner: { position: 'absolute', top: 8, left: 16, right: 16, zIndex: 20, backgroundColor: '#f97316', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 6 },
  newMessageBannerText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  noteCard: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#f9fafb' },
  noteBody: { fontSize: 14, color: '#374151', lineHeight: 20 },
  noteMeta: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  emptyText: { color: '#d1d5db', fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  bottomBar: { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  bigTimerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, borderRadius: 16, paddingVertical: 18 },
  bigTimerBtnStart: { backgroundColor: '#22c55e' },
  bigTimerBtnStop: { backgroundColor: '#ef4444' },
  bigTimerIcon: { fontSize: 28, color: '#fff' },
  bigTimerLabel: { fontSize: 20, fontWeight: '800', color: '#fff' },
  bigTimerElapsed: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 1 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  photoThumb: { borderRadius: 8, overflow: 'hidden' },
  photoImg: { width: 90, height: 90, borderRadius: 8 },
  completeBtn: { marginTop: 14, backgroundColor: '#22c55e', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  completeBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  completeOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  completeSheet: { backgroundColor: '#f9fafb', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, height: '82%' },
  completeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 4 },
  signoffLogo: { width: 150, height: 38, marginBottom: 4 },
  signoffCompany: { fontSize: 12, fontWeight: '800', color: colors.brandDark, marginBottom: 3 },
  completeTitle: { fontSize: 18, fontWeight: '800', color: '#111827' },
  completeClose: { fontSize: 15, color: '#6b7280', fontWeight: '600' },
  completeHint: { fontSize: 13, color: '#6b7280', lineHeight: 18, marginBottom: 12 },
  signatureLabel: { fontSize: 13, fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  signatureBox: { flex: 1, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', marginBottom: 12 },
  completeBusy: { position: 'absolute', left: 0, right: 0, bottom: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  completeBusyText: { color: '#22c55e', fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 32 },
  picker: { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  pickerTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 14 },
  invModeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  invModeBtn: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingVertical: 12, alignItems: 'center', backgroundColor: '#fff' },
  invModeBtnActive: { borderColor: '#f97316', backgroundColor: '#fff7ed' },
  invModeText: { fontSize: 15, fontWeight: '700', color: '#6b7280' },
  invModeTextActive: { color: '#c2410c' },
  invHint: { fontSize: 13, color: '#6b7280', marginBottom: 12, lineHeight: 18 },
  invUnitRow: { flexDirection: 'row', gap: 6 },
  invUnitBtn: { width: 48, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  invChip: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  invInput: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: '#111827', backgroundColor: '#fff' },
  invCreateBtn: { backgroundColor: '#f97316', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 14 },
  invCreateText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  pickerLabel: { fontSize: 16, color: '#374151' },
  kitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  kitMeta: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  kitBtn: { backgroundColor: '#f97316', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  kitBtnAlt: { backgroundColor: '#f3f4f6' },
  kitBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  kitBtnTextAlt: { color: '#374151' },
})
