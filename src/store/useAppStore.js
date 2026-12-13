import { create } from 'zustand';
import { fetchCwcStations, isCwcCacheFresh, loadCachedCwc, saveCachedCwc, } from '../data/cwc';
import { appendLocalAuditLog, clearLocalCache, loadSnapshotFromCache, saveSnapshotToCache, saveSosPingToCache, upsertCachedHazard, upsertCachedShelter, } from '../data/cache';
import { enqueueOfflineReport, flushOutbox, listOutboxReports } from '../data/outbox';
import { apiRequest, clearApiAccessToken, ensureAnonymousSession, getCachedApiSession, isPythonBackendConfigured, signInToPythonBackend, } from '../data/api';
import { publishLocalSyncEvent, subscribeToRealtimeUpdates } from '../data/realtime';
import { findBestSafeShelters } from '../routing/findShelter';
import { HUBBALLI_GRAPH } from '../routing/graph';
import { DEMO_CONTACTS, DEMO_HAZARDS, DEMO_SHELTERS } from '../seed/demoData';
const DEFAULT_LOCATION = {
    lat: 15.362,
    lng: 75.1235,
    label: 'Tolankere West (Bridge Demo)',
};
const DEMO_PROFILE_STORAGE_KEY = 'safe-shelter-demo-profile';
function loadSavedDemoProfile() {
    try {
        const raw = localStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
        if (!raw)
            return null;
        return JSON.parse(raw);
    }
    catch {
        return null;
    }
}
function formatEdgeLabel(edgeId) {
    if (!edgeId)
        return 'road segment';
    const edge = HUBBALLI_GRAPH.edges.find((e) => e.id === edgeId);
    return edge?.name ?? edgeId;
}
async function ensureAnonymousSessionIfNeeded() {
    if (!isPythonBackendConfigured)
        return 'demo-citizen-local';
    const cachedSession = getCachedApiSession();
    if (cachedSession)
        return cachedSession.user.id;
    const session = await ensureAnonymousSession();
    return session.user.id;
}
async function postHazardToPython(report) {
    await ensureAnonymousSessionIfNeeded();
    return apiRequest('/hazards', {
        method: 'POST',
        body: JSON.stringify(report),
    });
}
export const useAppStore = create((set, get) => ({
    initialized: false,
    loading: true,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    backendMode: isPythonBackendConfigured ? 'python' : 'local-demo',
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
    cwcFloodRiskEdges: { dangerEdgeIds: [], warningEdgeIds: [] },
    userLocation: DEFAULT_LOCATION,
    travelMode: 'drive',
    groupSize: 2,
    routeResult: null,
    routeAlert: null,
    toastMessage: null,
    authUser: null,
    staffProfile: isPythonBackendConfigured ? getCachedApiSession()?.profile ?? null : loadSavedDemoProfile(),
    initialize: async () => {
        const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
        set({ isOnline: online, loading: true });
        // 1. Load cached snapshot immediately so offline / cold boot works instantaneously
        const cached = await loadSnapshotFromCache();
        const hasCache = cached.shelters.length > 0;
        const initialShelters = hasCache ? cached.shelters : DEMO_SHELTERS;
        const initialHazards = hasCache ? cached.hazards : DEMO_HAZARDS;
        const initialContacts = cached.contacts.length > 0 ? cached.contacts : DEMO_CONTACTS;
        const initialSyncedAt = cached.lastSyncedAt ?? new Date().toISOString();
        if (!hasCache) {
            await saveSnapshotToCache({
                shelters: initialShelters,
                hazards: initialHazards,
                contacts: initialContacts,
                syncedAt: initialSyncedAt,
            });
        }
        const outbox = await listOutboxReports();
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
        });
        get().recomputeRoute();
        // Official CWC flood feed (inf.cwc.gov.in) — background, never blocks init/routing
        void get().refreshCwcFloods();
        // 2. If the Python API is configured and online, authenticate & sync live data
        if (isPythonBackendConfigured && online) {
            await get().syncNow();
        }
        // 3. Subscribe to online/offline browser transitions
        const onOnline = async () => {
            set({ isOnline: true });
            void get().refreshCwcFloods(true);
            await get().syncNow();
            set({ toastMessage: 'Back online — synced live shelter & hazard updates.' });
        };
        const onOffline = () => {
            set({
                isOnline: false,
                toastMessage: 'Offline mode active — routing from cached Hubballi snapshot.',
            });
        };
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        // 4. Subscribe to Python API events + cross-tab BroadcastChannel
        const unsubscribeRealtime = subscribeToRealtimeUpdates(async (event) => {
            if (event.type === 'shelter_upsert') {
                const now = new Date().toISOString();
                await upsertCachedShelter(event.shelter, now);
                const exists = get().shelters.some((s) => s.id === event.shelter.id);
                const nextShelters = exists
                    ? get().shelters.map((s) => (s.id === event.shelter.id ? event.shelter : s))
                    : [...get().shelters, event.shelter];
                set({ shelters: nextShelters, lastSyncedAt: now });
                get().recomputeRoute(`${event.shelter.name} capacity updated`);
            }
            else if (event.type === 'hazard_upsert') {
                const now = new Date().toISOString();
                await upsertCachedHazard(event.hazard, now);
                const exists = get().hazards.some((h) => h.id === event.hazard.id);
                const nextHazards = exists
                    ? get().hazards.map((h) => (h.id === event.hazard.id ? event.hazard : h))
                    : [...get().hazards, event.hazard];
                set({ hazards: nextHazards, lastSyncedAt: now });
                const label = formatEdgeLabel(event.hazard.edge_id);
                if (event.hazard.status === 'confirmed') {
                    get().recomputeRoute(`${label} blocked (${event.hazard.category.replace('_', ' ')})`);
                }
                else if (event.hazard.status === 'cleared') {
                    get().recomputeRoute(`${label} cleared`);
                }
                else {
                    get().recomputeRoute();
                }
            }
            else if (event.type === 'full_refresh') {
                if (isPythonBackendConfigured) {
                  await get().syncNow()
                  return
                }
                const snap = await loadSnapshotFromCache();
                if (snap.shelters.length > 0) {
                    set({
                        shelters: snap.shelters,
                        hazards: snap.hazards,
                        contacts: snap.contacts.length > 0 ? snap.contacts : DEMO_CONTACTS,
                        auditLog: snap.auditLog,
                        lastSyncedAt: snap.lastSyncedAt,
                    });
                    get().recomputeRoute();
                }
            }
        });
        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            unsubscribeRealtime();
        };
    },
    setUserLocation: (lat, lng, label) => {
        set({
            userLocation: {
                lat,
                lng,
                label: label ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            },
            routeAlert: null,
            cwcFloodRiskEdges: { dangerEdgeIds: [], warningEdgeIds: [] },
        });
        get().recomputeRoute();
    },
    setCwcFloodRiskEdges: (edges) => {
        const current = get().cwcFloodRiskEdges;
        const unchanged = current.dangerEdgeIds.length === edges.dangerEdgeIds.length &&
            current.warningEdgeIds.length === edges.warningEdgeIds.length &&
            current.dangerEdgeIds.every((id, index) => id === edges.dangerEdgeIds[index]) &&
            current.warningEdgeIds.every((id, index) => id === edges.warningEdgeIds[index]);
        if (unchanged)
            return;
        set({ cwcFloodRiskEdges: edges });
        get().recomputeRoute('CWC forecast risk updated');
    },
    setTravelMode: (mode) => {
        set({ travelMode: mode, routeAlert: null });
        get().recomputeRoute();
    },
    setGroupSize: (size) => {
        const safe = Math.max(1, Math.min(50, Math.floor(size || 1)));
        set({ groupSize: safe, routeAlert: null });
        get().recomputeRoute();
    },
    recomputeRoute: (changeHint) => {
        const prev = get().routeResult;
        const { userLocation, travelMode, groupSize, shelters, hazards, cwcFloodRiskEdges } = get();
        const next = findBestSafeShelters({
            userLat: userLocation.lat,
            userLng: userLocation.lng,
            mode: travelMode,
            groupSize,
            shelters,
            hazards,
            floodRiskEdges: cwcFloodRiskEdges,
            graph: HUBBALLI_GRAPH,
        });
        let nextAlert = get().routeAlert;
        if (changeHint && prev) {
            const prevPrimaryId = prev.primary?.shelter.id ?? null;
            const nextPrimaryId = next.primary?.shelter.id ?? null;
            const prevPath = prev.primary?.edgePath.join('>') ?? '';
            const nextPath = next.primary?.edgePath.join('>') ?? '';
            if (prevPrimaryId && !nextPrimaryId) {
                nextAlert = `No safe route available: ${changeHint}`;
            }
            else if (prevPrimaryId !== nextPrimaryId && next.primary) {
                nextAlert = `Route changed (${changeHint}) → now heading to ${next.primary.shelter.name}`;
            }
            else if (prevPath !== nextPath && next.primary) {
                nextAlert = `Route changed: ${changeHint}`;
            }
        }
        set({ routeResult: next, routeAlert: nextAlert });
    },
    dismissRouteAlert: () => set({ routeAlert: null }),
    clearToast: () => set({ toastMessage: null }),
    submitHazardReport: async (input) => {
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const { isOnline } = get();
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
            });
            const outbox = await listOutboxReports();
            set({
                outbox,
                toastMessage: 'Saved to offline outbox — will send automatically on reconnect.',
            });
            return { queuedOffline: true, id };
        }
        if (isPythonBackendConfigured) {
            try {
                const inserted = await postHazardToPython({
                    id,
                    category: input.category,
                    severity: input.severity,
                    edge_id: input.edge_id,
                    lat: input.lat,
                    lng: input.lng,
                    note: input.note || null,
                    created_at: createdAt,
                });
                const now = new Date().toISOString();
                await upsertCachedHazard(inserted, now);
                const nextHazards = [...get().hazards.filter((h) => h.id !== inserted.id), inserted];
                set({
                    hazards: nextHazards,
                    lastSyncedAt: now,
                    toastMessage: 'Hazard submitted as pending — awaiting verifier confirmation.',
                });
                publishLocalSyncEvent({ type: 'hazard_upsert', hazard: inserted });
                get().recomputeRoute();
                return { queuedOffline: false, id: inserted.id };
            }
            catch (err) {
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
                    });
                    set({ outbox: await listOutboxReports() });
                    return { queuedOffline: true, id };
                }
                throw err;
            }
        }
        // Local demo backend mode
        const newHazard = {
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
        };
        const now = new Date().toISOString();
        await upsertCachedHazard(newHazard, now);
        set({
            hazards: [...get().hazards, newHazard],
            lastSyncedAt: now,
            toastMessage: 'Report saved as pending — open /verify to confirm.',
        });
        publishLocalSyncEvent({ type: 'hazard_upsert', hazard: newHazard });
        get().recomputeRoute();
        return { queuedOffline: false, id };
    },
    reviewHazard: async (id, status, severity, edgeId) => {
        const { staffProfile } = get();
        if (staffProfile?.role !== 'verifier') {
            throw new Error('Permission denied: Verifier role required');
        }
        let updated;
        if (isPythonBackendConfigured) {
            updated = await apiRequest(`/hazards/${encodeURIComponent(id)}/review`, {
                method: 'PATCH',
                body: JSON.stringify({ status, severity, edge_id: edgeId }),
            });
        }
        else {
            const target = get().hazards.find((h) => h.id === id);
            if (!target)
                throw new Error('Hazard not found');
            updated = {
                ...target,
                status,
                severity,
                edge_id: edgeId,
            };
            const logEntry = await appendLocalAuditLog({
                actor: staffProfile.id,
                action: `review_hazard:${status}:${severity}`,
                target: id,
                at: new Date().toISOString(),
            });
            set({ auditLog: [logEntry, ...get().auditLog] });
        }
        const now = new Date().toISOString();
        await upsertCachedHazard(updated, now);
        set({
            hazards: get().hazards.map((h) => (h.id === id ? updated : h)),
            lastSyncedAt: now,
            toastMessage: `Hazard marked ${status} (${severity}).`,
        });
        publishLocalSyncEvent({ type: 'hazard_upsert', hazard: updated });
        const edgeLabel = formatEdgeLabel(updated.edge_id);
        if (status === 'confirmed') {
            get().recomputeRoute(`${edgeLabel} blocked`);
        }
        else if (status === 'cleared') {
            get().recomputeRoute(`${edgeLabel} cleared`);
        }
        else {
            get().recomputeRoute();
        }
    },
    changeBeds: async (shelterId, delta) => {
        const { staffProfile } = get();
        if (staffProfile?.role !== 'shelter_admin' || staffProfile.shelter_id !== shelterId) {
            throw new Error('Permission denied: Not assigned admin for this shelter');
        }
        let updated;
        if (isPythonBackendConfigured) {
            updated = await apiRequest(`/shelters/${encodeURIComponent(shelterId)}/beds`, {
                method: 'PATCH',
                body: JSON.stringify({ delta }),
            });
        }
        else {
            const target = get().shelters.find((s) => s.id === shelterId);
            if (!target)
                throw new Error('Shelter not found');
            const nextUsed = target.beds_used + delta;
            if (nextUsed < 0 || nextUsed > target.beds_total) {
                throw new Error(nextUsed > target.beds_total
                    ? 'Cannot exceed total bed capacity (no over-booking)'
                    : 'Occupied beds cannot be negative');
            }
            updated = {
                ...target,
                beds_used: nextUsed,
                updated_at: new Date().toISOString(),
            };
            const logEntry = await appendLocalAuditLog({
                actor: staffProfile.id,
                action: `change_beds:${delta >= 0 ? `+${delta}` : delta}`,
                target: shelterId,
                at: updated.updated_at,
            });
            set({ auditLog: [logEntry, ...get().auditLog] });
        }
        const now = new Date().toISOString();
        await upsertCachedShelter(updated, now);
        set({
            shelters: get().shelters.map((s) => (s.id === shelterId ? updated : s)),
            lastSyncedAt: now,
        });
        publishLocalSyncEvent({ type: 'shelter_upsert', shelter: updated });
        get().recomputeRoute(`${updated.name} beds updated`);
    },
    updateStock: async (shelterId, foodPackets, medicalKits, isOpen) => {
        const { staffProfile } = get();
        if (staffProfile?.role !== 'shelter_admin' || staffProfile.shelter_id !== shelterId) {
            throw new Error('Permission denied: Not assigned admin for this shelter');
        }
        if (foodPackets < 0 || medicalKits < 0) {
            throw new Error('Stock counts cannot be negative');
        }
        let updated;
        if (isPythonBackendConfigured) {
            updated = await apiRequest(`/shelters/${encodeURIComponent(shelterId)}/stock`, {
                method: 'PATCH',
                body: JSON.stringify({ food_packets: foodPackets, medical_kits: medicalKits, is_open: isOpen }),
            });
        }
        else {
            const target = get().shelters.find((s) => s.id === shelterId);
            if (!target)
                throw new Error('Shelter not found');
            updated = {
                ...target,
                food_packets: foodPackets,
                medical_kits: medicalKits,
                is_open: isOpen,
                updated_at: new Date().toISOString(),
            };
            const logEntry = await appendLocalAuditLog({
                actor: staffProfile.id,
                action: `update_stock:open=${isOpen},food=${foodPackets},med=${medicalKits}`,
                target: shelterId,
                at: updated.updated_at,
            });
            set({ auditLog: [logEntry, ...get().auditLog] });
        }
        const now = new Date().toISOString();
        await upsertCachedShelter(updated, now);
        set({
            shelters: get().shelters.map((s) => (s.id === shelterId ? updated : s)),
            lastSyncedAt: now,
            toastMessage: `${updated.name} stock & status saved.`,
        });
        publishLocalSyncEvent({ type: 'shelter_upsert', shelter: updated });
        get().recomputeRoute(`${updated.name} status updated`);
    },
    signInStaff: async (email, password) => {
        if (!isPythonBackendConfigured)
            throw new Error('Python backend is not configured in .env.local');
        const session = await signInToPythonBackend(email, password);
        if (!session.profile || session.user.isAnonymous) {
            clearApiAccessToken();
            throw new Error('No staff profile found for this account.');
        }
        set({
            authUser: {
                id: session.user.id,
                email: session.user.email ?? undefined,
                isAnonymous: false,
            },
            staffProfile: session.profile,
            toastMessage: `Signed in as ${session.profile.role.replace('_', ' ')}`,
        });
        await get().syncNow();
    },
    signInDemoStaff: (role, shelterId) => {
        if (isPythonBackendConfigured)
            return;
        const profile = {
            id: role === 'verifier' ? 'demo-verifier-01' : `demo-admin-${shelterId ?? 'default'}`,
            role,
            shelter_id: role === 'shelter_admin'
                ? (shelterId ?? get().shelters[0]?.id ?? null)
                : null,
        };
        localStorage.setItem(DEMO_PROFILE_STORAGE_KEY, JSON.stringify(profile));
        set({
            authUser: {
                id: profile.id,
                email: role === 'verifier' ? 'verifier@hubballi.demo' : 'admin@shelter.demo',
                isAnonymous: false,
            },
            staffProfile: profile,
            toastMessage: `Demo staff active: ${role.replace('_', ' ')}`,
        });
    },
    signOut: async () => {
        if (isPythonBackendConfigured) {
            clearApiAccessToken();
            const session = await ensureAnonymousSession();
            set({
                authUser: {
                    id: session.user.id,
                    isAnonymous: true,
                },
                staffProfile: null,
                toastMessage: 'Signed out',
            });
            await get().syncNow();
            return;
        }
        localStorage.removeItem(DEMO_PROFILE_STORAGE_KEY);
        set({ authUser: null, staffProfile: null, toastMessage: 'Signed out' });
    },
    syncNow: async () => {
        if (!navigator.onLine)
            return;
        if (!isPythonBackendConfigured) {
            const now = new Date().toISOString();
            await saveSnapshotToCache({
                shelters: get().shelters,
                hazards: get().hazards,
                contacts: get().contacts,
                syncedAt: now,
            });
            // Flush local outbox into local demo hazards
            const { sentIds } = await flushOutbox(async (item) => {
                const hazard = {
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
                };
                await upsertCachedHazard(hazard, now);
                set({
                    hazards: [...get().hazards.filter((h) => h.id !== hazard.id), hazard],
                });
                publishLocalSyncEvent({ type: 'hazard_upsert', hazard });
            });
            set({
                lastSyncedAt: now,
                outbox: await listOutboxReports(),
                ...(sentIds.length > 0
                    ? { toastMessage: `Flushed ${sentIds.length} queued offline report(s).` }
                    : {}),
            });
            return;
        }
        try {
            if (!getCachedApiSession()) {
                await ensureAnonymousSession();
            }
            const { sentIds } = await flushOutbox(async (item) => {
                await postHazardToPython(item);
            });
            const snapshot = await apiRequest('/bootstrap');
            const now = new Date().toISOString();
            await saveSnapshotToCache({
                shelters: snapshot.shelters,
                hazards: snapshot.hazards,
                contacts: snapshot.contacts,
                syncedAt: now,
            });
            set({
                shelters: snapshot.shelters,
                hazards: snapshot.hazards,
                contacts: snapshot.contacts.length > 0 ? snapshot.contacts : DEMO_CONTACTS,
                auditLog: snapshot.auditLog,
                outbox: await listOutboxReports(),
                lastSyncedAt: now,
                authUser: snapshot.authUser,
                staffProfile: snapshot.staffProfile,
                ...(sentIds.length > 0
                    ? { toastMessage: `Synced ${sentIds.length} queued offline report(s) to the Python backend.` }
                    : {}),
            });
            get().recomputeRoute();
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown backend error.';
            console.error('Python backend sync error:', err);
            set({
              toastMessage: `Backend sync failed: ${message}`,
              ...(isPythonBackendConfigured && !getCachedApiSession()
                ? { authUser: null, staffProfile: null }
                : {}),
            });
        }
    },
    refreshCwcFloods: async (force = false) => {
        if (get().cwcLoading)
            return;
        const cached = loadCachedCwc();
        if (cached && get().cwcStations.length === 0) {
            set({
                cwcStations: cached.stations,
                cwcFetchedAt: cached.fetchedAt,
                cwcSource: 'cache',
            });
        }
        if (!force && isCwcCacheFresh(get().cwcFetchedAt))
            return;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            if (get().cwcStations.length === 0) {
                set({ cwcError: 'You are offline and no cached CWC snapshot is available yet.' });
            }
            return;
        }
        set({ cwcLoading: true, cwcError: null });
        try {
            const stations = await fetchCwcStations();
            const fetchedAt = new Date().toISOString();
            saveCachedCwc(stations, fetchedAt);
            set({
                cwcStations: stations,
                cwcFetchedAt: fetchedAt,
                cwcSource: 'live',
                cwcLoading: false,
                cwcError: null,
            });
        }
        catch (err) {
            set({
                cwcLoading: false,
                cwcError: err instanceof Error
                    ? `Live CWC feed unreachable (${err.message}).${get().cwcStations.length ? ' Showing the last saved snapshot.' : ''}`
                    : 'Live CWC feed unreachable.',
            });
        }
    },
    resetDemoData: async () => {
        if (isPythonBackendConfigured) {
            set({
                toastMessage: 'Connected to the Python backend. Use the documented backend reset command to restore demo data.',
            });
            return;
        }
        await clearLocalCache();
        const now = new Date().toISOString();
        await saveSnapshotToCache({
            shelters: DEMO_SHELTERS,
            hazards: DEMO_HAZARDS,
            contacts: DEMO_CONTACTS,
            syncedAt: now,
        });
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
        });
        publishLocalSyncEvent({ type: 'full_refresh' });
        get().recomputeRoute();
    },
    sendSyntheticSos: async (headcount, medicalNeeds, note) => {
        const { userLocation } = get();
        const ping = {
            id: crypto.randomUUID(),
            lat: userLocation.lat,
            lng: userLocation.lng,
            headcount: Math.max(1, headcount),
            medicalNeeds: medicalNeeds.trim() || 'None specified',
            note: note.trim() || 'Stranded citizen requesting evacuation check',
            createdAt: new Date().toISOString(),
            status: 'simulated_dispatched',
        };
        await saveSosPingToCache(ping);
        set({
            sosPings: [ping, ...get().sosPings],
            toastMessage: '[Synthetic Demo] SOS ping logged for simulated rescue dispatch.',
        });
    },
}));
