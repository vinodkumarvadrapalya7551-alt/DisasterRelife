import {
  AlertOctagon,
  ArrowRight,
  BedDouble,
  Car,
  Clock3,
  Crosshair,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Package,
  PhoneCall,
  Radar,
  Route as RouteIcon,
  ShieldCheck,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assessCwcStation } from '../data/cwc'
import { HUBBALLI_GRAPH } from '../routing/graph'
import { PRESET_LOCATIONS } from '../seed/demoData'
import { useAppStore } from '../store/useAppStore'

function formatDistance(metres: number): string {
  return metres >= 1000 ? `${(metres / 1000).toFixed(2)} km` : `${metres} m`
}

export function RoutePanel({
  showGraphLines,
  onToggleGraphLines,
  onCenterOnRoute,
}: {
  showGraphLines: boolean
  onToggleGraphLines: () => void
  onCenterOnRoute: () => void
}) {
  const userLocation = useAppStore((s) => s.userLocation)
  const travelMode = useAppStore((s) => s.travelMode)
  const groupSize = useAppStore((s) => s.groupSize)
  const routeResult = useAppStore((s) => s.routeResult)
  const routeAlert = useAppStore((s) => s.routeAlert)
  const contacts = useAppStore((s) => s.contacts)
  const cwcStations = useAppStore((s) => s.cwcStations)
  const cwcFetchedAt = useAppStore((s) => s.cwcFetchedAt)
  const cwcSource = useAppStore((s) => s.cwcSource)
  const cwcLoading = useAppStore((s) => s.cwcLoading)

  const setUserLocation = useAppStore((s) => s.setUserLocation)
  const setTravelMode = useAppStore((s) => s.setTravelMode)
  const setGroupSize = useAppStore((s) => s.setGroupSize)
  const recomputeRoute = useAppStore((s) => s.recomputeRoute)
  const dismissRouteAlert = useAppStore((s) => s.dismissRouteAlert)

  const [locating, setLocating] = useState(false)

  const handleUseGps = () => {
    if (!navigator.geolocation || locating) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setUserLocation(pos.coords.latitude, pos.coords.longitude, 'Current GPS')
      },
      () => {
        setLocating(false)
        setUserLocation(15.3526, 75.1378, 'Rani Chennamma Circle (Fallback)')
      },
      { enableHighAccuracy: true, timeout: 6000 }
    )
  }

  const edgeNameMap = new Map(HUBBALLI_GRAPH.edges.map((e) => [e.id, e.name ?? e.id]))
  const primary = routeResult?.primary ?? null
  const backup = routeResult?.backup ?? null
  const primaryFree = primary ? primary.shelter.beds_total - primary.shelter.beds_used : 0
  const primaryPct = primary && primary.shelter.beds_total > 0
    ? Math.round((primary.shelter.beds_used / primary.shelter.beds_total) * 100)
    : 0

  const cwcSummary = useMemo(() => {
    if (cwcStations.length === 0) {
      return cwcLoading
        ? { text: 'Connecting to inf.cwc.gov.in…', alert: false }
        : { text: 'Live river forecasts from Central Water Commission', alert: false }
    }
    const assessments = cwcStations.map((s) => assessCwcStation(s))
    const alerts = assessments.filter((a) => a.peakStatus === 'warning' || a.peakStatus === 'danger').length
    const nearest = Math.min(...assessments.map((a) => a.distanceToHubballiKm))
    const when = cwcFetchedAt
      ? new Date(cwcFetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : ''
    const sourceLabel = cwcSource === 'live' ? 'Live' : `Saved ${when}`
    return {
      text: `${assessments.length} stations · ${alerts} alert${alerts === 1 ? '' : 's'} · nearest ${nearest.toLocaleString()} km · ${sourceLabel}`,
      alert: alerts > 0,
    }
  }, [cwcStations, cwcFetchedAt, cwcSource, cwcLoading])

  return (
    <aside className="glass order-2 relative z-20 -mt-16 mx-3 mb-4 flex h-max flex-col gap-4 overflow-y-auto p-4 sm:p-5 lg:order-1 lg:mx-0 lg:mt-0 lg:mb-0 lg:max-h-full xl:p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow flex items-center gap-2 text-cyan-300">
            <span className="live-dot" aria-hidden="true" />
            Hubballi Flood Evacuation
          </p>
          <h1 className="mt-1.5 font-display text-[22px] leading-tight font-extrabold tracking-tight text-white">
            Find Safe Shelter
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Routes avoid verified hazards and shelters that are already full.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleGraphLines}
          aria-pressed={showGraphLines}
          className={`btn btn-sm shrink-0 ${
            showGraphLines
              ? 'border border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
              : 'btn-ghost text-slate-400'
          }`}
          title="Toggle the 36-node road graph overlay (routing skeleton)"
        >
          <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {showGraphLines ? 'Graph On' : 'Graph'}
        </button>
      </div>

      {/* Live route change alert */}
      {routeAlert && (
        <div
          role="alert"
          className="animate-scale-in flex items-start justify-between gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertOctagon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-300" aria-hidden="true" />
            <span className="leading-snug font-semibold">{routeAlert}</span>
          </div>
          <button
            type="button"
            onClick={dismissRouteAlert}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-300 transition hover:bg-rose-500/20"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Location selector */}
      <section className="glass-flat space-y-3 p-3.5" aria-label="Starting location">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-2 text-xs text-slate-400">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 ring-1 ring-sky-400/30">
              <MapPin className="h-4 w-4 text-sky-300" aria-hidden="true" />
            </span>
            <span className="truncate">
              Start · <strong className="font-semibold text-white">{userLocation.label}</strong>
            </span>
          </span>
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="btn btn-ghost btn-sm shrink-0"
            aria-label="Use my GPS location"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin text-sky-300" aria-hidden="true" />
            ) : (
              <Crosshair className="h-4 w-4 text-sky-300" aria-hidden="true" />
            )}
            {locating ? 'Locating…' : 'GPS'}
          </button>
        </div>

        <select
          aria-label="Quick Hubballi start location"
          value=""
          onChange={(e) => {
            const preset = PRESET_LOCATIONS.find((p) => p.label === e.target.value)
            if (preset) setUserLocation(preset.lat, preset.lng, preset.label)
          }}
          className="select text-xs"
        >
          <option value="" disabled>
            Jump to a Hubballi demo preset — or tap the map
          </option>
          {PRESET_LOCATIONS.map((loc) => (
            <option key={loc.label} value={loc.label}>
              {loc.label}
            </option>
          ))}
        </select>
        {routeResult?.snappedStartNode && (
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Navigation className="h-3 w-3 text-slate-400" aria-hidden="true" />
            Snapped to junction:{' '}
            <span className="font-medium text-slate-300">
              {routeResult.snappedStartNode.label ?? routeResult.snappedStartNode.id}
            </span>
          </p>
        )}
      </section>

      {/* Mode + Group Size controls */}
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="segmented min-w-[168px] flex-1" role="group" aria-label="Travel mode">
          <button
            type="button"
            aria-pressed={travelMode === 'walk'}
            onClick={() => setTravelMode('walk')}
            className="segmented-btn"
            data-active={travelMode === 'walk'}
          >
            <Footprints className="h-4 w-4" aria-hidden="true" />
            Walk
          </button>
          <button
            type="button"
            aria-pressed={travelMode === 'drive'}
            onClick={() => setTravelMode('drive')}
            className="segmented-btn"
            data-active={travelMode === 'drive'}
          >
            <Car className="h-4 w-4" aria-hidden="true" />
            Drive
          </button>
        </div>

        <div className="glass-flat flex items-center gap-1 rounded-2xl px-1.5 py-1" aria-label="Group size">
          <Users className="ml-1.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <span className="pr-1 text-xs font-medium text-slate-400">Group</span>
          <button
            type="button"
            onClick={() => setGroupSize(groupSize - 1)}
            disabled={groupSize <= 1}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-lg font-bold text-slate-100 transition hover:bg-white/12 disabled:opacity-35"
            aria-label="Decrease group size"
          >
            −
          </button>
          <span className="w-7 text-center font-display text-base font-extrabold text-white" aria-live="polite">
            {groupSize}
          </span>
          <button
            type="button"
            onClick={() => setGroupSize(groupSize + 1)}
            disabled={groupSize >= 50}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-lg font-bold text-slate-100 transition hover:bg-white/12 disabled:opacity-35"
            aria-label="Increase group size"
          >
            +
          </button>
        </div>
      </div>

      {/* One-tap large CTA */}
      <button
        type="button"
        onClick={() => {
          recomputeRoute()
          onCenterOnRoute()
        }}
        className="btn btn-primary btn-lg w-full"
      >
        <Navigation className="h-5 w-5" aria-hidden="true" />
        Find Safe Shelter Now
      </button>
      <p className="-mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" aria-hidden="true" />
        Pending reports never affect routing · Full shelters are skipped automatically
      </p>

      {/* Primary Route Result OR No Safe Route State */}
      {primary ? (
        <div className="animate-scale-in relative space-y-4 overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-b from-emerald-500/12 via-emerald-500/6 to-transparent p-4">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-cyan-400" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2 pt-1">
            <div className="min-w-0">
              <span className="eyebrow inline-flex items-center gap-1.5 text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Best Safe Shelter
              </span>
              <h2 className="mt-1 truncate font-display text-lg font-extrabold tracking-tight text-white">
                {primary.shelter.name}
              </h2>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/18 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
              <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
              {primaryFree} free
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Occupancy</span>
              <span className="font-mono text-slate-300">
                {primary.shelter.beds_used}/{primary.shelter.beds_total} · {primaryPct}%
              </span>
            </div>
            <div className="capacity-bar" role="progressbar" aria-valuenow={primaryPct} aria-valuemin={0} aria-valuemax={100} aria-label="Shelter occupancy">
              <div
                className={`capacity-fill ${primaryFree === 0 ? 'bg-rose-500' : primaryFree < 10 ? 'bg-gradient-to-r from-amber-400 to-orange-400' : 'bg-gradient-to-r from-emerald-400 to-cyan-400'}`}
                style={{ width: `${Math.min(100, primaryPct)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="glass-flat p-2.5 text-center">
              <RouteIcon className="mx-auto h-4 w-4 text-cyan-300" aria-hidden="true" />
              <div className="mt-1 text-[9px] font-bold tracking-widest text-slate-500 uppercase">Distance</div>
              <div className="font-mono text-xs font-bold text-white">{formatDistance(primary.totalMetres)}</div>
            </div>
            <div className="glass-flat p-2.5 text-center">
              <Clock3 className="mx-auto h-4 w-4 text-cyan-300" aria-hidden="true" />
              <div className="mt-1 text-[9px] font-bold tracking-widest text-slate-500 uppercase">
                ETA · {travelMode}
              </div>
              <div className="font-mono text-xs font-bold text-white">~{primary.estimatedMinutes} min</div>
            </div>
            <div className="glass-flat p-2.5 text-center">
              <Package className="mx-auto h-4 w-4 text-emerald-300" aria-hidden="true" />
              <div className="mt-1 text-[9px] font-bold tracking-widest text-slate-500 uppercase">Stock</div>
              <div className="font-mono text-xs font-bold text-emerald-300">
                {primary.shelter.food_packets}F · {primary.shelter.medical_kits}M
              </div>
            </div>
          </div>

          {primary.hasPenalizedEdges && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
              Route passes low/medium hazard roads with a Dijkstra safety penalty (1.3× / 3× cost) — still
              the safest available path.
            </p>
          )}

          {/* Road sequence timeline */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              <RouteIcon className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              Path · {primary.edgePath.length} segment{primary.edgePath.length === 1 ? '' : 's'}
            </div>
            {primary.edgePath.length === 0 ? (
              <div className="text-xs font-medium text-emerald-300">
                You are already at this shelter junction.
              </div>
            ) : (
              <ol className="relative max-h-40 space-y-2.5 overflow-y-auto border-l border-white/10 pl-5 pr-1">
                {primary.edgePath.map((edgeId, idx) => (
                  <li key={`${edgeId}-${idx}`} className="relative flex items-center gap-2 text-xs text-slate-200">
                    <span className="absolute top-1/2 -left-[30px] flex h-4.5 w-4.5 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 font-mono text-[9px] font-bold text-slate-950 ring-2 ring-[#0a101d]">
                      {idx + 1}
                    </span>
                    <span className="truncate">{edgeNameMap.get(edgeId) ?? edgeId}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {backup && (
            <div className="rounded-xl border border-dashed border-sky-400/35 bg-sky-500/8 p-3 text-xs">
              <div className="text-[10px] font-bold tracking-widest text-sky-300 uppercase">Backup Shelter</div>
              <div className="mt-0.5 font-semibold text-white">{backup.shelter.name}</div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                {formatDistance(backup.totalMetres)} · {backup.shelter.beds_total - backup.shelter.beds_used} beds free
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="animate-scale-in relative space-y-3 overflow-hidden rounded-2xl border border-rose-400/35 bg-gradient-to-b from-rose-500/14 to-transparent p-4">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-orange-400" aria-hidden="true" />
          <div className="flex items-start gap-2.5 pt-1">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/18 ring-1 ring-rose-400/40">
              <AlertOctagon className="h-5 w-5 text-rose-300" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-rose-100">No Safe Route Available</h2>
              <p className="mt-1 text-xs leading-relaxed text-rose-100/85">
                {routeResult?.reasonIfNone === 'all_shelters_full_or_closed'
                  ? `No open shelter currently has ${groupSize} free bed${groupSize === 1 ? '' : 's'}. Never proceed to a closed or full site.`
                  : 'All road paths to eligible shelters are blocked by confirmed hazards. No unsafe route will be drawn — contact emergency services below.'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-rose-400/25 bg-black/30 p-2.5">
            <div className="flex items-center gap-1.5 px-1 text-[11px] font-bold tracking-wider text-rose-300 uppercase">
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              Emergency Contacts · Synthetic Demo
            </div>
            {contacts.slice(0, 3).map((c) => (
              <a
                key={c.id}
                href={`tel:${c.phone}`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-xs transition hover:bg-white/8"
              >
                <span className="truncate text-slate-200">{c.name}</span>
                <span className="shrink-0 font-mono font-bold text-cyan-300">{c.phone}</span>
              </a>
            ))}
            <Link
              to="/shelters"
              className="flex min-h-11 items-center px-3 text-[11px] font-semibold text-cyan-300 hover:underline"
            >
              Open SOS Pin &amp; all emergency contacts →
            </Link>
          </div>
        </div>
      )}

      {/* Secondary action */}
      <Link
        to="/report"
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/18 active:scale-[0.99]"
      >
        <TriangleAlert className="h-4.5 w-4.5" aria-hidden="true" />
        Report a Blockage on This Route
      </Link>

      {/* Official CWC flood intelligence */}
      <Link
        to="/cwc"
        className="glass-flat group flex min-h-16 w-full items-center gap-3 rounded-2xl p-3.5 transition hover:border-cyan-400/40 hover:bg-cyan-500/8"
        aria-label="Open India Flood Watch — live Central Water Commission forecasts"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/30">
          <Radar className="h-5 w-5 text-cyan-300" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
            CWC Flood Watch · inf.cwc.gov.in
          </span>
          <span className={`mt-0.5 block truncate text-xs ${cwcSummary.alert ? 'font-semibold text-amber-200' : 'text-slate-300'}`}>
            {cwcSummary.text}
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </aside>
  )
}
