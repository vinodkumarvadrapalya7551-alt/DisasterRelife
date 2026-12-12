import {
  ChevronDown,
  CloudOff,
  ExternalLink,
  Loader2,
  MapPin,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assessCwcStation, CWC_PORTAL_URL } from '../data/cwc'
import { useAppStore } from '../store/useAppStore'
import type { CwcFloodStatus, CwcStation, CwcStationAssessment } from '../types'

const STATUS_META: Record<CwcFloodStatus, { label: string; pill: string; dot: string; text: string }> = {
  normal: {
    label: 'Normal',
    pill: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35',
    dot: 'bg-emerald-400',
    text: 'text-emerald-300',
  },
  warning: {
    label: 'Above Warning',
    pill: 'bg-amber-500/18 text-amber-300 ring-amber-400/40',
    dot: 'bg-amber-400',
    text: 'text-amber-300',
  },
  danger: {
    label: 'Above Danger',
    pill: 'bg-rose-500/18 text-rose-300 ring-rose-400/40',
    dot: 'bg-rose-400',
    text: 'text-rose-300',
  },
  unknown: {
    label: 'No Data',
    pill: 'bg-white/8 text-slate-400 ring-white/15',
    dot: 'bg-slate-500',
    text: 'text-slate-400',
  },
}

function StatusPill({ status }: { status: CwcFloodStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide uppercase ring-1 ${meta.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot} ${(status === 'warning' || status === 'danger') ? 'animate-pulse' : ''}`} aria-hidden="true" />
      {meta.label}
    </span>
  )
}

function fmtLevel(v: number | null): string {
  return v === null ? '—' : `${v.toFixed(2)} m`
}

function fmtWhen(at: string | null): string {
  if (!at) return '—'
  const d = new Date(at.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return at
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function LevelGauge({ station, current }: { station: CwcStation; current: number | null }) {
  const peak = station.levels.reduce((max, p) => Math.max(max, p.level), 0)
  const scaleMax = Math.max((station.dangerLevel ?? 0) * 1.12, peak, current ?? 0, 1)
  const pct = (v: number | null) => (v === null ? null : Math.min(100, Math.max(0, (v / scaleMax) * 100)))
  const fill = pct(current)
  const warnPct = pct(station.warningLevel)
  const dangerPct = pct(station.dangerLevel)
  const fillColor =
    current === null
      ? 'bg-slate-600'
      : station.dangerLevel !== null && current >= station.dangerLevel
        ? 'bg-gradient-to-r from-rose-500 to-rose-400'
        : station.warningLevel !== null && current >= station.warningLevel
          ? 'bg-gradient-to-r from-amber-400 to-orange-400'
          : 'bg-gradient-to-r from-emerald-400 to-cyan-400'

  return (
    <div aria-hidden="true">
      <div className="relative h-2 rounded-full bg-white/8">
        <div className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ${fillColor}`} style={{ width: `${fill ?? 0}%` }} />
        {warnPct !== null && (
          <span className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 rounded bg-amber-300" style={{ left: `${warnPct}%` }} />
        )}
        {dangerPct !== null && (
          <span className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 rounded bg-rose-300" style={{ left: `${dangerPct}%` }} />
        )}
      </div>
      <div className="relative mt-1 h-3.5 font-mono text-[9px] text-slate-500">
        {warnPct !== null && (
          <span className="absolute -translate-x-1/2 text-amber-300/90" style={{ left: `${Math.min(94, Math.max(6, warnPct))}%` }}>WL</span>
        )}
        {dangerPct !== null && (
          <span className="absolute -translate-x-1/2 text-rose-300/90" style={{ left: `${Math.min(94, Math.max(6, dangerPct))}%` }}>DL</span>
        )}
      </div>
    </div>
  )
}

function ForecastSparkline({ station }: { station: CwcStation }) {
  const { points, area, warnY, dangerY, peakX, peakY, firstLabel, lastLabel } = useMemo(() => {
    const pts = station.levels
    const W = 320
    const H = 96
    const padL = 6
    const padR = 34
    const padT = 10
    const padB = 16
    const values = pts.map((p) => p.level)
    const hi = Math.max(...values, station.dangerLevel ?? 0, station.warningLevel ?? 0) * 1.04
    const loRaw = Math.min(...values, station.warningLevel ?? station.normalLevel ?? 0)
    const lo = Math.max(0, loRaw - (hi - loRaw) * 0.12)
    const y = (v: number) => padT + (1 - (v - lo) / Math.max(hi - lo, 0.001)) * (H - padT - padB)
    const x = (i: number) => padL + (pts.length > 1 ? (i / (pts.length - 1)) * (W - padL - padR) : 0)
    const coords = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.level).toFixed(1)}`)
    const areaPath = `${coords.join(' ')} ${x(pts.length - 1).toFixed(1)},${H - padB} ${x(0).toFixed(1)},${H - padB}`
    let peakIdx = 0
    values.forEach((v, i) => {
      if (v > values[peakIdx]) peakIdx = i
    })
    return {
      points: coords.join(' '),
      area: areaPath,
      warnY: station.warningLevel !== null ? y(station.warningLevel) : null,
      dangerY: station.dangerLevel !== null ? y(station.dangerLevel) : null,
      peakX: x(peakIdx),
      peakY: y(values[peakIdx] ?? 0),
      firstLabel: pts[0] ? fmtWhen(pts[0].at) : '',
      lastLabel: pts.length ? fmtWhen(pts[pts.length - 1].at) : '',
    }
  }, [station])

  if (station.levels.length === 0) {
    return <p className="text-xs text-slate-500">No forecast points published for this station.</p>
  }

  return (
    <figure>
      <svg viewBox="0 0 320 96" className="w-full" role="img" aria-label={`48-hour forecast chart for ${station.name}`}>
        {dangerY !== null && (
          <>
            <line x1={6} x2={314} y1={dangerY} y2={dangerY} stroke="#fb7185" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
            <text x={292} y={dangerY - 3} fill="#fb7185" fontSize="7.5" fontWeight="700">DANGER</text>
          </>
        )}
        {warnY !== null && (
          <>
            <line x1={6} x2={314} y1={warnY} y2={warnY} stroke="#fbbf24" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
            <text x={292} y={warnY - 3} fill="#fbbf24" fontSize="7.5" fontWeight="700">WARNING</text>
          </>
        )}
        <polygon points={area} fill="rgba(34,211,238,0.08)" />
        <polyline points={points} fill="none" stroke="#22d3ee" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={peakX} cy={peakY} r="3" fill="#ffffff" stroke="#22d3ee" strokeWidth="1.5" />
        <text x={6} y={93} fill="#64748b" fontSize="7.5">{firstLabel}</text>
        <text x={314} y={93} fill="#64748b" fontSize="7.5" textAnchor="end">{lastLabel}</text>
      </svg>
      <figcaption className="mt-1 text-[10px] text-slate-500">
        Forecast water level (m) · dashed lines = CWC warning &amp; danger levels · dot = 48h peak
      </figcaption>
    </figure>
  )
}

function StationCard({
  assessment,
  expanded,
  onToggle,
  index,
}: {
  assessment: CwcStationAssessment
  expanded: boolean
  onToggle: () => void
  index: number
}) {
  const { station, currentLevel, currentAt, currentStatus, peakLevel, peakAt, peakStatus } = assessment
  return (
    <article
      className="glass card-hover animate-fade-up flex flex-col justify-between p-5"
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[15px] font-bold text-white">{station.name}</h3>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {station.state} · {station.basin}
            </p>
          </div>
          <StatusPill status={currentStatus} />
        </div>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 ring-1 ring-white/10">
          <MapPin className="h-3 w-3 text-cyan-300" aria-hidden="true" />
          {assessment.distanceToHubballiKm.toLocaleString()} km from Hubballi
        </div>

        <div className="mt-4">
          <LevelGauge station={station} current={currentLevel} />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="glass-flat px-2 py-2.5">
            <div className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">Now</div>
            <div className="mt-0.5 font-mono text-[13px] font-bold text-white">{fmtLevel(currentLevel)}</div>
            <div className="truncate text-[9px] text-slate-500">{fmtWhen(currentAt)}</div>
          </div>
          <div className="glass-flat px-2 py-2.5">
            <div className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">48h Peak</div>
            <div className={`mt-0.5 font-mono text-[13px] font-bold ${STATUS_META[peakStatus].text}`}>{fmtLevel(peakLevel)}</div>
            <div className="truncate text-[9px] text-slate-500">{fmtWhen(peakAt)}</div>
          </div>
          <div className="glass-flat px-2 py-2.5">
            <div className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">Danger</div>
            <div className="mt-0.5 font-mono text-[13px] font-bold text-rose-300">{fmtLevel(station.dangerLevel)}</div>
            <div className="truncate text-[9px] text-slate-500">WL {fmtLevel(station.warningLevel)}</div>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="btn btn-ghost btn-sm w-full justify-between"
        >
          48-hour forecast
          <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {expanded && (
          <div className="animate-scale-in mt-3 space-y-3">
            <ForecastSparkline station={station} />
            {(station.inundationGeoJsonUrl || station.placesAtRiskUrl) && (
              <div className="flex flex-wrap gap-2">
                {station.inundationGeoJsonUrl && (
                  <a
                    href={station.inundationGeoJsonUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm flex-1"
                  >
                    Inundation Map <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                {station.placesAtRiskUrl && (
                  <a
                    href={station.placesAtRiskUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm flex-1"
                  >
                    Places at Risk <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

type StatusFilter = 'all' | CwcFloodStatus
type SortMode = 'nearest' | 'peakPct' | 'name'

export function CwcFloodWatchPage() {
  const stations = useAppStore((s) => s.cwcStations)
  const fetchedAt = useAppStore((s) => s.cwcFetchedAt)
  const source = useAppStore((s) => s.cwcSource)
  const loading = useAppStore((s) => s.cwcLoading)
  const error = useAppStore((s) => s.cwcError)
  const refresh = useAppStore((s) => s.refreshCwcFloods)

  const [query, setQuery] = useState('')
  const [basin, setBasin] = useState('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortMode>('nearest')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    void refresh()
  }, [refresh])

  const assessments = useMemo(
    () => stations.map((s) => assessCwcStation(s)),
    [stations]
  )

  const basins = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of assessments) counts.set(a.station.basin, (counts.get(a.station.basin) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [assessments])

  const statesCovered = useMemo(
    () => new Set(assessments.map((a) => a.station.state)).size,
    [assessments]
  )

  const dangerAlerts = assessments.filter((a) => a.peakStatus === 'danger')
  const warningAlerts = assessments.filter((a) => a.peakStatus === 'warning')
  const nearest3 = useMemo(
    () => [...assessments].sort((a, b) => a.distanceToHubballiKm - b.distanceToHubballiKm).slice(0, 3),
    [assessments]
  )
  const forecastWindow = useMemo(() => {
    const first = assessments.find((a) => a.station.levels.length > 0)?.station.levels[0]
    const lastStation = assessments.find((a) => a.station.levels.length > 0)?.station
    const last = lastStation?.levels[lastStation.levels.length - 1]
    return first && last ? `${fmtWhen(first.at)} → ${fmtWhen(last.at)}` : null
  }, [assessments])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = assessments.filter((a) => {
      if (basin !== 'All' && a.station.basin !== basin) return false
      if (statusFilter !== 'all' && a.currentStatus !== statusFilter) return false
      if (q) {
        const hay = `${a.station.name} ${a.station.state} ${a.station.basin}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (sort === 'nearest') return list.sort((a, b) => a.distanceToHubballiKm - b.distanceToHubballiKm)
    if (sort === 'name') return list.sort((a, b) => a.station.name.localeCompare(b.station.name))
    return list.sort((a, b) => {
      const pct = (x: CwcStationAssessment) =>
        x.peakLevel !== null && x.station.dangerLevel ? x.peakLevel / x.station.dangerLevel : 0
      return pct(b) - pct(a)
    })
  }, [assessments, query, basin, statusFilter, sort])

  const statusCounts = useMemo(() => {
    const counts: Record<CwcFloodStatus, number> = { normal: 0, warning: 0, danger: 0, unknown: 0 }
    for (const a of assessments) counts[a.currentStatus] += 1
    return counts
  }, [assessments])

  const focusStation = (name: string) => {
    setQuery(name)
    setBasin('All')
    setStatusFilter('all')
    setSort('name')
    requestAnimationFrame(() => {
      document.getElementById('cwc-explorer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const resetFilters = () => {
    setQuery('')
    setBasin('All')
    setStatusFilter('all')
    setSort('nearest')
  }

  const hasData = assessments.length > 0

  return (
    <div className="animate-fade-up mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 md:pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2 text-cyan-300">
            <Radar className="h-4 w-4" aria-hidden="true" />
            Official Government Data · Central Water Commission
          </p>
          <h1 className="page-title mt-1.5">India Flood Watch — Live CWC Forecasts</h1>
          <p className="page-subtitle">
            Real-time river levels and 48-hour flood forecasts streamed directly from the Central
            Water Commission&apos;s portal at{' '}
            <a href={CWC_PORTAL_URL} target="_blank" rel="noreferrer" className="font-semibold text-cyan-300 hover:underline">
              inf.cwc.gov.in
            </a>
            . DisasterRelife displays them unaltered — routing decisions stay with verified local reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh(true)}
            disabled={loading}
            className="btn btn-primary"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Fetching…' : 'Refresh Live Data'}
          </button>
          <a href={CWC_PORTAL_URL} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Official Portal <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Feed status strip */}
      <div className="glass flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-xs text-slate-300">
        {source === 'live' ? (
          <span className="inline-flex items-center gap-2 font-semibold text-emerald-300">
            <span className="live-dot" aria-hidden="true" /> LIVE from inf.cwc.gov.in
          </span>
        ) : source === 'cache' ? (
          <span className="inline-flex items-center gap-2 font-semibold text-amber-300">
            <CloudOff className="h-4 w-4" aria-hidden="true" /> Saved snapshot (offline / cached)
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 font-semibold text-slate-400">
            <Radar className="h-4 w-4" aria-hidden="true" /> Not fetched yet
          </span>
        )}
        {fetchedAt && (
          <span className="text-slate-400">
            Fetched{' '}
            <span className="font-mono font-medium text-slate-200">
              {new Date(fetchedAt).toLocaleString()}
            </span>
          </span>
        )}
        {forecastWindow && <span className="hidden text-slate-500 sm:inline">Forecast window: {forecastWindow}</span>}
        {loading && <span className="inline-flex items-center gap-1.5 text-cyan-300"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Updating…</span>}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/12 p-4 text-xs text-rose-200">
          <span className="inline-flex items-center gap-2">
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <a href={CWC_PORTAL_URL} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            Open inf.cwc.gov.in <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}

      {/* Alert banner */}
      {hasData && dangerAlerts.length === 0 && warningAlerts.length === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-400/35">
            <ShieldCheck className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold text-emerald-100">No flood alerts in the current CWC forecast</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/80">
              None of the {assessments.length} reporting stations is forecast to reach its warning
              level in the next 48 hours.
            </p>
          </div>
        </div>
      )}
      {dangerAlerts.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-400/45 bg-rose-500/14 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 ring-1 ring-rose-400/40">
            <TriangleAlert className="h-5 w-5 text-rose-300" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold text-rose-100">
              {dangerAlerts.length} station{dangerAlerts.length === 1 ? '' : 's'} forecast above DANGER level
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-100/85">
              {dangerAlerts.slice(0, 4).map((a) => `${a.station.name} (${fmtLevel(a.peakLevel)})`).join(' · ')}
              {dangerAlerts.length > 4 ? ` and ${dangerAlerts.length - 4} more` : ''}
            </p>
          </div>
        </div>
      )}
      {dangerAlerts.length === 0 && warningAlerts.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-400/45 bg-amber-500/14 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 ring-1 ring-amber-400/40">
            <TriangleAlert className="h-5 w-5 text-amber-300" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold text-amber-100">
              {warningAlerts.length} station{warningAlerts.length === 1 ? '' : 's'} forecast above WARNING level
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-100/85">
              {warningAlerts.slice(0, 4).map((a) => `${a.station.name} (${fmtLevel(a.peakLevel)})`).join(' · ')}
              {warningAlerts.length > 4 ? ` and ${warningAlerts.length - 4} more` : ''}
            </p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          { label: 'Stations reporting', value: hasData ? String(assessments.length) : '—' },
          { label: 'Basins covered', value: hasData ? String(basins.length) : '—' },
          { label: 'States covered', value: hasData ? String(statesCovered) : '—' },
          {
            label: '48h alerts',
            value: hasData ? String(dangerAlerts.length + warningAlerts.length) : '—',
            alert: dangerAlerts.length + warningAlerts.length > 0,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="glass-flat p-4 text-center sm:text-left">
            <div className={`font-display text-2xl font-extrabold ${kpi.alert ? 'text-rose-300' : 'text-white'}`}>{kpi.value}</div>
            <div className="mt-1 text-[10px] font-bold tracking-widest text-slate-500 uppercase">{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* Nearest to Hubballi */}
      {nearest3.length > 0 && (
        <section className="glass p-5 sm:p-6" aria-label="Nearest CWC stations to Hubballi">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 font-display text-base font-extrabold text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/30">
                <MapPin className="h-4.5 w-4.5 text-cyan-300" aria-hidden="true" />
              </span>
              Nearest CWC Stations to Hubballi
            </h2>
            <Link to="/" className="btn btn-ghost btn-sm">Open Hubballi Live Map →</Link>
          </div>
          <div className="mt-4 space-y-2">
            {nearest3.map((a) => (
              <button
                key={a.station.id}
                type="button"
                onClick={() => focusStation(a.station.name)}
                className="glass-flat group flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-3 text-left transition hover:border-cyan-400/35 hover:bg-cyan-500/8"
              >
                <span className="min-w-[170px] flex-1">
                  <span className="block truncate text-sm font-bold text-white">{a.station.name}</span>
                  <span className="block text-[11px] text-slate-400">
                    {a.station.state} · {a.station.basin} · <span className="font-mono">{a.distanceToHubballiKm.toLocaleString()} km</span>
                  </span>
                </span>
                <span className="font-mono text-xs text-slate-300">
                  Now <strong className="text-white">{fmtLevel(a.currentLevel)}</strong>
                  <span className="text-slate-500"> · WL {fmtLevel(a.station.warningLevel)} · DL {fmtLevel(a.station.dangerLevel)}</span>
                </span>
                <StatusPill status={a.currentStatus} />
              </button>
            ))}
          </div>
          <p className="mt-3.5 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
            <Radar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            Honest coverage note: the CWC C-Flood feed currently publishes Godavari, Ganga, Mahanadi,
            Brahmaputra &amp; Tapi basin stations — there is no Karnataka/Hubballi station in it yet. For
            Hubballi streets, DisasterRelife routes on locally verified citizen hazard reports above.
          </p>
        </section>
      )}

      {/* Explorer */}
      <section id="cwc-explorer" className="scroll-mt-28 space-y-4" aria-label="Station explorer">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-white">Station Explorer</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {hasData ? `${filtered.length} of ${assessments.length} stations shown` : 'Waiting for the CWC feed…'}
            </p>
          </div>
          <select
            aria-label="Sort stations"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="select w-[190px] text-xs"
          >
            <option value="nearest">Nearest to Hubballi</option>
            <option value="peakPct">Highest vs danger level</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search station, state or basin…"
              aria-label="Search CWC stations"
              className="input pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by basin">
          {['All', ...basins.map(([name]) => name)].map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={basin === b}
              onClick={() => setBasin(b)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
                basin === b
                  ? 'border-cyan-400/60 bg-cyan-500/18 text-cyan-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/8'
              }`}
            >
              {b === 'All' ? 'All Basins' : b.replace(' BASIN', '')}
              {b !== 'All' && (
                <span className="font-mono text-[10px] opacity-70">
                  {basins.find(([name]) => name === b)?.[1] ?? 0}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="segmented max-w-md overflow-x-auto" role="group" aria-label="Filter by current status">
          {(
            [
              ['all', 'All', assessments.length],
              ['normal', 'Normal', statusCounts.normal],
              ['warning', 'Warning', statusCounts.warning],
              ['danger', 'Danger', statusCounts.danger],
            ] as Array<[StatusFilter, string, number]>
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className="segmented-btn shrink-0"
              data-active={statusFilter === key}
            >
              {label}
              <span className={`font-mono text-[10px] ${statusFilter === key ? 'text-slate-900/70' : 'text-slate-500'}`}>{count}</span>
            </button>
          ))}
        </div>

        {/* Results */}
        {loading && !hasData ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="glass p-5">
                <div className="skeleton h-5 w-2/3" />
                <div className="skeleton mt-3 h-4 w-1/3" />
                <div className="skeleton mt-5 h-2 w-full" />
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="skeleton h-14" />
                  <div className="skeleton h-14" />
                  <div className="skeleton h-14" />
                </div>
              </div>
            ))}
          </div>
        ) : !hasData ? (
          <div className="glass animate-scale-in p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/12 ring-1 ring-rose-400/30">
              <CloudOff className="h-6 w-6 text-rose-300" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-display text-base font-bold text-white">Live CWC feed unavailable</h3>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-400">
              {error ?? 'Could not reach inf.cwc.gov.in just now. Check your connection and try again — Hubballi routing is unaffected.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => void refresh(true)} className="btn btn-primary btn-sm">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
              </button>
              <a href={CWC_PORTAL_URL} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                View on inf.cwc.gov.in <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass animate-scale-in p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
              <Search className="h-6 w-6 text-slate-400" aria-hidden="true" />
            </span>
            <h3 className="mt-4 font-display text-base font-bold text-white">No stations match</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
              Try a different search or clear the basin/status filters.
            </p>
            <button type="button" onClick={resetFilters} className="btn btn-primary btn-sm mt-4">
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((a, i) => (
              <StationCard
                key={a.station.id}
                assessment={a}
                index={i}
                expanded={expandedId === a.station.id}
                onToggle={() => setExpandedId((cur) => (cur === a.station.id ? null : a.station.id))}
              />
            ))}
          </div>
        )}
      </section>

      <p className="border-t border-white/6 pt-5 text-center text-[11px] leading-relaxed text-slate-500">
        Levels, thresholds and inundation links: Central Water Commission of India via{' '}
        <a href={CWC_PORTAL_URL} target="_blank" rel="noreferrer" className="font-semibold text-slate-300 hover:text-cyan-300 hover:underline">
          inf.cwc.gov.in
        </a>{' '}
        (C-Flood Early Warning System) — displayed unaltered. In a real emergency, dial{' '}
        <a href="tel:112" className="font-semibold text-cyan-300 hover:underline">112</a>.
      </p>
    </div>
  )
}
