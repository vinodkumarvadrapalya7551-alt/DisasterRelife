import { create } from 'zustand'
import {
  fetchCwcStations,
  isCwcCacheFresh,
  loadCachedCwc,
  saveCachedCwc,
} from '../data/cwc'
import {
  appendLocalAuditLog,
  clearLocalCache,
  loadSnapshotFromCache,
  saveSnapshotToCache,
  saveSosPingToCache,
  upsertCachedHazard,
  upsertCachedShelter,
} from '../data/cache'
import { enqueueOfflineReport, flushOutbox, listOutboxReports } from '../data/outbox'
import { publishLocalSyncEvent, subscribeToRealtimeUpdates } from '../data/realtime'
import { isSupabaseConfigured, supabase } from '../data/supabase'
import { findBestSafeShelters } from '../routing/findShelter'
import { HUBBALLI_GRAPH } from '../routing/graph'
import { DEMO_CONTACTS, DEMO_HAZARDS, DEMO_SHELTERS } from '../seed/demoData'
import type {
  AuditLogEntry,
  CwcStation,
  EmergencyContact,
  Hazard,
  HazardCategory,
  HazardSeverity,
  HazardStatus,
  OutboxReport,
  SafeShelterSearchResult,
  Shelter,
  SosPing,
  StaffProfile,
  StaffRole,
  TravelMode,
} from '../types'

interface UserLocation {
  lat: number
  lng: number
  label: string
}

interface AuthUserSummary {
  id: string
  email?: string
  isAnonymous: boolean
}

interface AppState {
  initialized: boolean
  loading: boolean
  isOnline: boolean
  backendMode: 'supabase' | 'local-demo'
  lastSyncedAt: string | null

  shelters: Shelter[]
  hazards: Hazard[]
  contacts: EmergencyContact[]
  outbox: OutboxReport[]
  auditLog: AuditLogEntry[]
  sosPings: SosPing[]

  cwcStations: CwcStation[]
  cwcFetchedAt: string | null
  cwcSource: 'live' | 'cache' | null
  cwcLoading: boolean
  cwcError: string | null

  userLocation: UserLocation
  travelMode: TravelMode
  groupSize: number
  routeResult: SafeShelterSearchResult | null
  routeAlert: string | null
  toastMessage: string | null

  authUser: AuthUserSummary | null
  staffProfile: StaffProfile | null

  initialize: () => Promise<() => void>
  setUserLocation: (lat: number, lng: number, label?: string) => void
  setTravelMode: (mode: TravelMode) => void
  setGroupSize: (size: number) => void
  recomputeRoute: (changeHint?: string) => void
  dismissRouteAlert: () => void
  clearToast: () => void

  submitHazardReport: (input: {
    category: HazardCategory
    severity: HazardSeverity
    edge_id: string | null
    lat: number
    lng: number
    note: string
  }) => Promise<{ queuedOffline: boolean; id: string }>

  reviewHazard: (
    id: string,
    status: Exclude<HazardStatus, 'pending'>,
    severity: HazardSeverity,
    edgeId: string | null
  ) => Promise<void>

  changeBeds: (shelterId: string, delta: number) => Promise<void>
  updateStock: (
    shelterId: string,
    foodPackets: number,
    medicalKits: number,
    isOpen: boolean
  ) => Promise<void>

  signInStaff: (email: string, password: string) => Promise<void>
  signInDemoStaff: (role: StaffRole, shelterId?: string) => void
  signOut: () => Promise<void>

  syncNow: () => Promise<void>
  refreshCwcFloods: (force?: boolean) => Promise<void>
  resetDemoData: () => Promise<void>
  sendSyntheticSos: (headcount: number, medicalNeeds: string, note: string) => Promise<void>
}

const DEFAULT_LOCATION: UserLocation = {
  lat: 15.362,
  lng: 75.1235,
  label: 'Tolankere West (Bridge Demo)',
}

const DEMO_PROFILE_STORAGE_KEY = 'safe-shelter-demo-profile'

function loadSavedDemoProfile(): StaffProfile | null {
  try {
    const raw = localStorage.getItem(DEMO_PROFILE_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as StaffProfile
  } catch {
    return null
  }
}

function formatEdgeLabel(edgeId: string | null): string {
  if (!edgeId) return 'road segment'
  const edge = HUBBALLI_GRAPH.edges.find((e) => e.id === edgeId)
  return edge?.name ?? edgeId
}

async function ensureAnonymousSessionIfNeeded(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return 'demo-citizen-local'
  const { data } = await supabase.auth.getSession()
  if (data.session?.user) return data.session.user.id
  const { data: anonData, error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  return anonData.user?.id ?? null
}

async function postHazardToSupabase(report: {
  id: string
  category: HazardCategory
  severity: HazardSeverity
  edge_id: string | null
  lat: number
  lng: number
  note: string | null
  created_at: string
}): Promise<Hazard> {
  if (!supabase) throw new Error('Supabase client not initialized')
  const userId = await ensureAnonymousSessionIfNeeded()
  const { data, error } = await supabase
    .from('hazards')
    .insert({
      id: report.id,
      category: report.category,
      severity: report.severity,
      status: 'pending',
      edge_id: report.edge_id,
      lat: report.lat,
      lng: report.lng,
      note: report.note,
      reported_by: userId,
      created_at: report.created_at,
    })
    .select()
    .single()

  if (error) throw error
  return data as Hazard
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  loading: true,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  backendMode: isSupabaseConfigured ? 'supabase' : 'local-demo',
  lastSyncedAt: null,

  shelters: DEMO_SHELTERS,
  hazards: DEMO_HAZARDS,
  contacts: DEMO_CONTACTS,
  outbox: [],
  auditLog: [],
  sosPings: [],

  cwcStations: [],
  cwcFetchedAt: null,
  cwcSource: null,
  cwcLoading: false,
  cwcError: null,

  userLocation: DEFAULT_LOCATION,
  travelMode: 'drive',
  groupSize: 2,
  routeResult: null,
  routeAlert: null,
  toastMessage: null,

  authUser: null,
  staffProfile: isSupabaseConfigured ? null : loadSavedDemoProfile(),

  initialize: async () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true
    set({ isOnline: online, loading: true })

    // 1. Load cached snapshot immediately so offline / cold boot works instantaneously
    const cached = await loadSnapshotFromCache()
    const hasCache = cached.shelters.length > 0
    const initialShelters = hasCache ? cached.shelters : DEMO_SHELTERS
    const initialHazards = hasCache ? cached.hazards : DEMO_HAZARDS
    const initialContacts = cached.contacts.length > 0 ? cached.contacts : DEMO_CONTACTS
    const initialSyncedAt = cached.lastSyncedAt ?? new Date().toISOString()

    if (!hasCache) {
      await saveSnapshotToCache({
        shelters: initialShelters,
        hazards: initialHazards,
        contacts: initialContacts,
        syncedAt: initialSyncedAt,
      })
    }

    const outbox = await listOutboxReports()

    set({
      shelters: initialShelters,
      hazards: initialHazards,
      contacts: initialContacts,
      outbox,
      auditLog: cached.auditLog,
      sosPings: cached.sosPings,
      lastSyncedAt: initialSyncedAt,
      initialized: true,
      loading: false,
    })

    get().recomputeRoute()

    // Official CWC flood feed (inf.cwc.gov.in) — background, never blocks init/routing
    void get().refreshCwcFloods()

    // 2. If Supabase is configured and online, authenticate & sync live data
    if (isSupabaseConfigured && supabase && online) {
      await get().syncNow()
    }

    // 3. Subscribe to online/offline browser transitions
    const onOnline = async () => {
      set({ isOnline: true })
      void get().refreshCwcFloods(true)
      await get().syncNow()
      set({ toastMessage: 'Back online — synced live shelter & hazard updates.' })
    }
    const onOffline = () => {
      set({
        isOnline: false,
        toastMessage: 'Offline mode active — routing from cached Hubballi snapshot.',
      })
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    // 4. Subscribe to Supabase Realtime + cross-tab BroadcastChannel
    const unsubscribeRealtime = subscribeToRealtimeUpdates(async (event) => {
      if (event.type === 'shelter_upsert') {
        const now = new Date().toISOString()
        await upsertCachedShelter(event.shelter, now)
        const exists = get().shelters.some((s) => s.id === event.shelter.id)
        const nextShelters = exists
          ? get().shelters.map((s) => (s.id === event.shelter.id ? event.shelter : s))
          : [...get().shelters, event.shelter]
        set({ shelters: nextShelters, lastSyncedAt: now })
        get().recomputeRoute(`${event.shelter.name} capacity updated`)
      } else if (event.type === 'hazard_upsert') {
        const now = new Date().toISOString()
        await upsertCachedHazard(event.hazard, now)
        const exists = get().hazards.some((h) => h.id === event.hazard.id)
        const nextHazards = exists
          ? get().hazards.map((h) => (h.id === event.hazard.id ? event.hazard : h))
          : [...get().hazards, event.hazard]
        set({ hazards: nextHazards, lastSyncedAt: now })
        const label = formatEdgeLabel(event.hazard.edge_id)
        if (event.hazard.status === 'confirmed') {
          get().recomputeRoute(`${label} blocked (${event.hazard.category.replace('_', ' ')})`)
        } else if (event.hazard.status === 'cleared') {
          get().recomputeRoute(`${label} cleared`)
        } else {
          get().recomputeRoute()
        }
      } else if (event.type === 'full_refresh') {
        const snap = await loadSnapshotFromCache()
        if (snap.shelters.length > 0) {
          set({
            shelters: snap.shelters,
            hazards: snap.hazards,
            contacts: snap.contacts.length > 0 ? snap.contacts : DEMO_CONTACTS,
            auditLog: snap.auditLog,
            lastSyncedAt: snap.lastSyncedAt,
          })
          get().recomputeRoute()
        }
      }
    })

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      unsubscribeRealtime()
    }
  },

  setUserLocation: (lat, lng, label) => {
    set({
      userLocation: {
        lat,
        lng,
        label: label ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      },
      routeAlert: null,
    })
    get().recomputeRoute()
  },

  setTravelMode: (mode) => {
    set({ travelMode: mode, routeAlert: null })
    get().recomputeRoute()
  },

  setGroupSize: (size) => {
    const safe = Math.max(1, Math.min(50, Math.floor(size || 1)))
    set({ groupSize: safe, routeAlert: null })
    get().recomputeRoute()
  },

  recomputeRoute: (changeHint) => {
    const prev = get().routeResult
    const { userLocation, travelMode, groupSize, shelters, hazards } = get()
    const next = findBestSafeShelters({
      userLat: userLocation.lat,
      userLng: userLocation.lng,
      mode: travelMode,
      groupSize,
      shelters,
      hazards,
      graph: HUBBALLI_GRAPH,
    })

    let nextAlert = get().routeAlert
    if (changeHint && prev) {
      const prevPrimaryId = prev.primary?.shelter.id ?? null
      const nextPrimaryId = next.primary?.shelter.id ?? null
      const prevPath = prev.primary?.edgePath.join('>') ?? ''
      const nextPath = next.primary?.edgePath.join('>') ?? ''

      if (prevPrimaryId && !nextPrimaryId) {
        nextAlert = `No safe route available: ${changeHint}`
      } else if (prevPrimaryId !== nextPrimaryId && next.primary) {
        nextAlert = `Route changed (${changeHint}) → now heading to ${next.primary.shelter.name}`
      } else if (prevPath !== nextPath && next.primary) {
        nextAlert = `Route changed: ${changeHint}`
      }
    }

    set({ routeResult: next, routeAlert: nextAlert })
  },

  dismissRouteAlert: () => set({ routeAlert: null }),
  clearToast: () => set({ toastMessage: null }),

  submitHazardReport: async (input) => {
    const id = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    const { isOnline } = get()

    // Offline -> enqueue in Dexie outbox with client-generated UUID
    if (!isOnline) {
      await enqueueOfflineReport({
        id,
        category: input.category,
        severity: input.severity,
        edge_id: input.edge_id,
        lat: input.lat,
        lng: input.lng,
        note: input.note || null,
        created_at: createdAt,
      })
      const outbox = await listOutboxReports()
      set({
        outbox,
        toastMessage: 'Saved to offline outbox — will send automatically on reconnect.',
      })
      return { queuedOffline: true, id }
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const inserted = await postHazardToSupabase({
          id,
          category: input.category,
          severity: input.severity,
          edge_id: input.edge_id,
          lat: input.lat,
          lng: input.lng,
          note: input.note || null,
          created_at: createdAt,
        })
        const now = new Date().toISOString()
        await upsertCachedHazard(inserted, now)
        const nextHazards = [...get().hazards.filter((h) => h.id !== inserted.id), inserted]
        set({
          hazards: nextHazards,
          lastSyncedAt: now,
          toastMessage: 'Hazard submitted as pending — awaiting verifier confirmation.',
        })
        publishLocalSyncEvent({ type: 'hazard_upsert', hazard: inserted })
        get().recomputeRoute()
        return { queuedOffline: false, id: inserted.id }
      } catch (err) {
        // If network dropped mid-flight, queue safely in outbox
        if (!navigator.onLine) {
          await enqueueOfflineReport({
            id,
            category: input.category,
            severity: input.severity,
            edge_id: input.edge_id,
            lat: input.lat,
            lng: input.lng,
            note: input.note || null,
            created_at: createdAt,
          })
          set({ outbox: await listOutboxReports() })
          return { queuedOffline: true, id }
        }
        throw err
      }
    }

    // Local demo backend mode
    const newHazard: Hazard = {
      id,
      category: input.category,
      severity: input.severity,
      status: 'pending',
      edge_id: input.edge_id,
      lat: input.lat,
      lng: input.lng,
      note: input.note || null,
      reported_by: get().authUser?.id ?? 'demo-citizen',
      created_at: createdAt,
    }
    const now = new Date().toISOString()
    await upsertCachedHazard(newHazard, now)
    set({
      hazards: [...get().hazards, newHazard],
      lastSyncedAt: now,
      toastMessage: 'Report saved as pending — open /verify to confirm.',
    })
    publishLocalSyncEvent({ type: 'hazard_upsert', hazard: newHazard })
    get().recomputeRoute()
    return { queuedOffline: false, id }
  },

  reviewHazard: async (id, status, severity, edgeId) => {
    const { staffProfile } = get()
    if (staffProfile?.role !== 'verifier') {
      throw new Error('Permission denied: Verifier role required')
    }

    let updated: Hazard
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('review_hazard', {
        p_id: id,
        p_status: status,
        p_severity: severity,
        p_edge_id: edgeId,
      })
      if (error) throw error
      updated = data as Hazard
    } else {
      const target = get().hazards.find((h) => h.id === id)
      if (!target) throw new Error('Hazard not found')
      updated = {
        ...target,
        status,
        severity,
        edge_id: edgeId,
      }
      const logEntry = await appendLocalAuditLog({
        actor: staffProfile.id,
        action: `review_hazard:${status}:${severity}`,
        target: id,
        at: new Date().toISOString(),
      })
      set({ auditLog: [logEntry, ...get().auditLog] })
    }

    const now = new Date().toISOString()
    await upsertCachedHazard(updated, now)
    set({
      hazards: get().hazards.map((h) => (h.id === id ? updated : h)),
      lastSyncedAt: now,
      toastMessage: `Hazard marked ${status} (${severity}).`,
    })
    publishLocalSyncEvent({ type: 'hazard_upsert', hazard: updated })
    const edgeLabel = formatEdgeLabel(updated.edge_id)
    if (status === 'confirmed') {
      get().recomputeRoute(`${edgeLabel} blocked`)
    } else if (status === 'cleared') {
      get().recomputeRoute(`${edgeLabel} cleared`)
    } else {
      get().recomputeRoute()
    }
  },

  changeBeds: async (shelterId, delta) => {
    const { staffProfile } = get()
    if (staffProfile?.role !== 'shelter_admin' || staffProfile.shelter_id !== shelterId) {
      throw new Error('Permission denied: Not assigned admin for this shelter')
    }

    let updated: Shelter
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('change_beds', {
        p_shelter_id: shelterId,
        p_delta: delta,
      })
      if (error) throw error
      updated = data as Shelter
    } else {
      const target = get().shelters.find((s) => s.id === shelterId)
      if (!target) throw new Error('Shelter not found')
      const nextUsed = target.beds_used + delta
      if (nextUsed < 0 || nextUsed > target.beds_total) {
        throw new Error(
          nextUsed > target.beds_total
            ? 'Cannot exceed total bed capacity (no over-booking)'
            : 'Occupied beds cannot be negative'
        )
      }
      updated = {
        ...target,
        beds_used: nextUsed,
        updated_at: new Date().toISOString(),
      }
      const logEntry = await appendLocalAuditLog({
        actor: staffProfile.id,
        action: `change_beds:${delta >= 0 ? `+${delta}` : delta}`,
        target: shelterId,
        at: updated.updated_at,
      })
      set({ auditLog: [logEntry, ...get().auditLog] })
    }

    const now = new Date().toISOString()
    await upsertCachedShelter(updated, now)
    set({
      shelters: get().shelters.map((s) => (s.id === shelterId ? updated : s)),
      lastSyncedAt: now,
    })
    publishLocalSyncEvent({ type: 'shelter_upsert', shelter: updated })
    get().recomputeRoute(`${updated.name} beds updated`)
  },

  updateStock: async (shelterId, foodPackets, medicalKits, isOpen) => {
    const { staffProfile } = get()
    if (staffProfile?.role !== 'shelter_admin' || staffProfile.shelter_id !== shelterId) {
      throw new Error('Permission denied: Not assigned admin for this shelter')
    }
    if (foodPackets < 0 || medicalKits < 0) {
      throw new Error('Stock counts cannot be negative')
    }

    let updated: Shelter
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('update_stock', {
        p_shelter_id: shelterId,
        p_food_packets: foodPackets,
        p_medical_kits: medicalKits,
        p_is_open: isOpen,
      })
      if (error) throw error
      updated = data as Shelter
    } else {
      const target = get().shelters.find((s) => s.id === shelterId)
      if (!target) throw new Error('Shelter not found')
      updated = {
        ...target,
        food_packets: foodPackets,
        medical_kits: medicalKits,
        is_open: isOpen,
        updated_at: new Date().toISOString(),
      }
      const logEntry = await appendLocalAuditLog({
        actor: staffProfile.id,
        action: `update_stock:open=${isOpen},food=${foodPackets},med=${medicalKits}`,
        target: shelterId,
        at: updated.updated_at,
      })
      set({ auditLog: [logEntry, ...get().auditLog] })
    }

    const now = new Date().toISOString()
    await upsertCachedShelter(updated, now)
    set({
      shelters: get().shelters.map((s) => (s.id === shelterId ? updated : s)),
      lastSyncedAt: now,
      toastMessage: `${updated.name} stock & status saved.`,
    })
    publishLocalSyncEvent({ type: 'shelter_upsert', shelter: updated })
    get().recomputeRoute(`${updated.name} status updated`)
  },

  signInStaff: async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase keys not configured in .env.local')
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    const user = data.user
    if (!user) throw new Error('No user returned from sign-in')

    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('id, role, shelter_id')
      .eq('id', user.id)
      .single()
    if (profErr || !profile) {
      throw new Error('No staff profile found for this account in public.profiles')
    }

    set({
      authUser: { id: user.id, email: user.email, isAnonymous: false },
      staffProfile: profile as StaffProfile,
      toastMessage: `Signed in as ${profile.role.replace('_', ' ')}`,
    })
    await get().syncNow()
  },

  signInDemoStaff: (role, shelterId) => {
    if (isSupabaseConfigured) return
    const profile: StaffProfile = {
      id: role === 'verifier' ? 'demo-verifier-01' : `demo-admin-${shelterId ?? 'default'}`,
      role,
      shelter_id:
        role === 'shelter_admin'
          ? (shelterId ?? get().shelters[0]?.id ?? null)
          : null,
    }
    localStorage.setItem(DEMO_PROFILE_STORAGE_KEY, JSON.stringify(profile))
    set({
      authUser: {
        id: profile.id,
        email: role === 'verifier' ? 'verifier@hubballi.demo' : 'admin@shelter.demo',
        isAnonymous: false,
      },
      staffProfile: profile,
      toastMessage: `Demo staff active: ${role.replace('_', ' ')}`,
    })
  },

  signOut: async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    }
    localStorage.removeItem(DEMO_PROFILE_STORAGE_KEY)
    set({ authUser: null, staffProfile: null, toastMessage: 'Signed out' })
  },

  syncNow: async () => {
    if (!navigator.onLine) return
    if (!isSupabaseConfigured || !supabase) {
      const now = new Date().toISOString()
      await saveSnapshotToCache({
        shelters: get().shelters,
        hazards: get().hazards,
        contacts: get().contacts,
        syncedAt: now,
      })
      // Flush local outbox into local demo hazards
      const { sentIds } = await flushOutbox(async (item) => {
        const hazard: Hazard = {
          id: item.id,
          category: item.category,
          severity: item.severity,
          status: 'pending',
          edge_id: item.edge_id,
          lat: item.lat,
          lng: item.lng,
          note: item.note,
          reported_by: 'offline-outbox-citizen',
          created_at: item.created_at,
        }
        await upsertCachedHazard(hazard, now)
        set({
          hazards: [...get().hazards.filter((h) => h.id !== hazard.id), hazard],
        })
        publishLocalSyncEvent({ type: 'hazard_upsert', hazard })
      })
      set({
        lastSyncedAt: now,
        outbox: await listOutboxReports(),
        ...(sentIds.length > 0
          ? { toastMessage: `Flushed ${sentIds.length} queued offline report(s).` }
          : {}),
      })
      return
    }

    try {
      // Check current session & staff profile
      const { data: sessionData } = await supabase.auth.getSession()
      let user = sessionData.session?.user ?? null
      if (!user) {
        const { data: anon } = await supabase.auth.signInAnonymously()
        user = anon.user ?? null
      }

      let staffProfile: StaffProfile | null = null
      if (user && !user.is_anonymous) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id, role, shelter_id')
          .eq('id', user.id)
          .maybeSingle()
        staffProfile = (prof as StaffProfile | null) ?? null
      }

      // Flush offline outbox first
      const { sentIds } = await flushOutbox(async (item) => {
        await postHazardToSupabase(item)
      })

      const [sheltersRes, hazardsRes, contactsRes] = await Promise.all([
        supabase.from('shelters').select('*').order('name'),
        supabase.from('hazards').select('*').order('created_at', { ascending: false }),
        supabase.from('contacts').select('*').order('id'),
      ])

      if (sheltersRes.error) throw sheltersRes.error
      if (hazardsRes.error) throw hazardsRes.error
      if (contactsRes.error) throw contactsRes.error

      let auditLog = get().auditLog
      if (staffProfile?.role === 'verifier') {
        const auditRes = await supabase
          .from('audit_log')
          .select('*')
          .order('id', { ascending: false })
          .limit(50)
        if (!auditRes.error && auditRes.data) {
          auditLog = auditRes.data as AuditLogEntry[]
        }
      }

      const now = new Date().toISOString()
      const shelters = (sheltersRes.data ?? []) as Shelter[]
      const hazards = (hazardsRes.data ?? []) as Hazard[]
      const contacts = (contactsRes.data ?? []) as EmergencyContact[]

      await saveSnapshotToCache({
        shelters,
        hazards,
        contacts,
        syncedAt: now,
      })

      set({
        shelters,
        hazards,
        contacts: contacts.length > 0 ? contacts : DEMO_CONTACTS,
        auditLog,
        outbox: await listOutboxReports(),
        lastSyncedAt: now,
        authUser: user
          ? { id: user.id, email: user.email, isAnonymous: Boolean(user.is_anonymous) }
          : null,
        staffProfile,
        ...(sentIds.length > 0
          ? { toastMessage: `Synced ${sentIds.length} queued offline report(s) to Supabase.` }
          : {}),
      })
      get().recomputeRoute()
    } catch (err) {
      console.error('Supabase sync error:', err)
    }
  },

  refreshCwcFloods: async (force = false) => {
    if (get().cwcLoading) return

    const cached = loadCachedCwc()
    if (cached && get().cwcStations.length === 0) {
      set({
        cwcStations: cached.stations,
        cwcFetchedAt: cached.fetchedAt,
        cwcSource: 'cache',
      })
    }

    if (!force && isCwcCacheFresh(get().cwcFetchedAt)) return

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (get().cwcStations.length === 0) {
        set({ cwcError: 'You are offline and no cached CWC snapshot is available yet.' })
      }
      return
    }

    set({ cwcLoading: true, cwcError: null })
    try {
      const stations = await fetchCwcStations()
      const fetchedAt = new Date().toISOString()
      saveCachedCwc(stations, fetchedAt)
      set({
        cwcStations: stations,
        cwcFetchedAt: fetchedAt,
        cwcSource: 'live',
        cwcLoading: false,
        cwcError: null,
      })
    } catch (err) {
      set({
        cwcLoading: false,
        cwcError:
          err instanceof Error
            ? `Live CWC feed unreachable (${err.message}).${get().cwcStations.length ? ' Showing the last saved snapshot.' : ''}`
            : 'Live CWC feed unreachable.',
      })
    }
  },

  resetDemoData: async () => {
    if (isSupabaseConfigured) {
      set({
        toastMessage:
          'Connected to live Supabase: run "npm run reset-demo" on the host laptop to reset Postgres.',
      })
      return
    }
    await clearLocalCache()
    const now = new Date().toISOString()
    await saveSnapshotToCache({
      shelters: DEMO_SHELTERS,
      hazards: DEMO_HAZARDS,
      contacts: DEMO_CONTACTS,
      syncedAt: now,
    })
    set({
      shelters: DEMO_SHELTERS,
      hazards: DEMO_HAZARDS,
      contacts: DEMO_CONTACTS,
      outbox: [],
      auditLog: [],
      sosPings: [],
      lastSyncedAt: now,
      routeAlert: null,
      toastMessage: 'Demo state reset to initial Hubballi flood scenario.',
    })
    publishLocalSyncEvent({ type: 'full_refresh' })
    get().recomputeRoute()
  },

  sendSyntheticSos: async (headcount, medicalNeeds, note) => {
    const { userLocation } = get()
    const ping: SosPing = {
      id: crypto.randomUUID(),
      lat: userLocation.lat,
      lng: userLocation.lng,
      headcount: Math.max(1, headcount),
      medicalNeeds: medicalNeeds.trim() || 'None specified',
      note: note.trim() || 'Stranded citizen requesting evacuation check',
      createdAt: new Date().toISOString(),
      status: 'simulated_dispatched',
    }
    await saveSosPingToCache(ping)
    set({
      sosPings: [ping, ...get().sosPings],
      toastMessage:
        '[Synthetic Demo] SOS ping logged for simulated rescue dispatch.',
    })
  },
}))
