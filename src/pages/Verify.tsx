import L from 'leaflet'
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  Lock,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapView } from '../components/MapView'
import { CategoryChip, SeverityBadge, StatusBadge } from '../components/SeverityBadge'
import { HUBBALLI_GRAPH } from '../routing/graph'
import { useAppStore } from '../store/useAppStore'
import type { Hazard, HazardSeverity } from '../types'

const SEVERITY_ACCENT: Record<HazardSeverity, string> = {
  high: '#fb7185',
  medium: '#fb923c',
  low: '#fbbf24',
}

function HazardReviewCard({
  hazard,
  onReview,
}: {
  hazard: Hazard
  onReview: (
    id: string,
    status: 'confirmed' | 'rejected' | 'cleared',
    severity: HazardSeverity,
    edgeId: string | null
  ) => Promise<void>
}) {
  const [severity, setSeverity] = useState<HazardSeverity>(hazard.severity)
  const [edgeId, setEdgeId] = useState<string>(hazard.edge_id ?? HUBBALLI_GRAPH.edges[0].id)
  const [busy, setBusy] = useState(false)
  const previewMapRef = useRef<L.Map | null>(null)
  const previewLayerRef = useRef<L.LayerGroup | null>(null)

  const renderPreviewOverlay = (map: L.Map) => {
    if (!previewLayerRef.current) {
      previewLayerRef.current = L.layerGroup().addTo(map)
    }
    const group = previewLayerRef.current
    group.clearLayers()

    const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]))
    const edge = HUBBALLI_GRAPH.edges.find((e) => e.id === edgeId)
    if (edge) {
      const a = nodeMap.get(edge.from)
      const b = nodeMap.get(edge.to)
      if (a && b) {
        L.polyline(
          [
            [a.lat, a.lng],
            [b.lat, b.lng],
          ],
          { color: '#f43f5e', weight: 6, opacity: 0.9 }
        ).addTo(group)
      }
    }
    L.circleMarker([hazard.lat, hazard.lng], {
      radius: 8,
      color: '#ffffff',
      fillColor: '#f43f5e',
      fillOpacity: 1,
      weight: 2,
    }).addTo(group)
  }

  useEffect(() => {
    if (previewMapRef.current) {
      renderPreviewOverlay(previewMapRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edgeId, hazard.lat, hazard.lng])

  const handleAction = async (status: 'confirmed' | 'rejected' | 'cleared') => {
    setBusy(true)
    try {
      await onReview(hazard.id, status, severity, edgeId || null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article
      className="glass animate-fade-up relative grid grid-cols-1 gap-4 overflow-hidden p-4 sm:p-5 lg:grid-cols-[1.25fr_280px]"
      style={{ borderLeft: `3px solid ${SEVERITY_ACCENT[hazard.severity]}` }}
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip category={hazard.category} />
          <SeverityBadge severity={hazard.severity} />
          <StatusBadge status={hazard.status} />
          <span className="ml-auto font-mono text-[11px] text-slate-500">
            {new Date(hazard.created_at).toLocaleTimeString()}
          </span>
        </div>

        {/* Plain-text report note (never rendered as HTML) */}
        <p className="glass-flat rounded-2xl border-l-2 px-4 py-3 text-sm leading-relaxed text-slate-200" style={{ borderLeftColor: SEVERITY_ACCENT[hazard.severity] }}>
          {hazard.note || 'No citizen note attached.'}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`sev-${hazard.id}`} className="field-label">
              Verified Severity
            </label>
            <select
              id={`sev-${hazard.id}`}
              value={severity}
              onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
              className="select text-xs"
            >
              <option value="low">Low · 1.3× travel cost</option>
              <option value="medium">Medium · 3× travel cost</option>
              <option value="high">High · Edge removed</option>
            </select>
          </div>

          <div>
            <label htmlFor={`edge-${hazard.id}`} className="field-label">
              Affected Road Segment
            </label>
            <select
              id={`edge-${hazard.id}`}
              value={edgeId}
              onChange={(e) => setEdgeId(e.target.value)}
              className="select text-xs"
            >
              {HUBBALLI_GRAPH.edges.map((edge) => (
                <option key={edge.id} value={edge.id}>
                  {edge.name ?? edge.id}
                  {edge.isBridge ? ' (Bridge)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {hazard.status !== 'confirmed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('confirmed')}
              className="btn bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-[0_8px_28px_-8px_rgba(244,63,94,0.55)] hover:brightness-110"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              Confirm Hazard
            </button>
          )}
          {hazard.status === 'pending' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('rejected')}
              className="btn btn-ghost"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Reject
            </button>
          )}
          {hazard.status === 'confirmed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('cleared')}
              className="btn btn-primary"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              )}
              Clear Resolved Hazard
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-500">
          Confirming instantly re-routes every open app via Realtime. Pending reports have no routing effect.
        </p>
      </div>

      {/* Mini map preview */}
      <div className="h-48 overflow-hidden rounded-2xl border border-white/10 lg:h-full lg:min-h-[220px]">
        <MapView
          center={[hazard.lat, hazard.lng]}
          zoom={15}
          showGraphLines
          onMapReady={(map) => {
            previewMapRef.current = map
            renderPreviewOverlay(map)
          }}
        />
      </div>
    </article>
  )
}

export function VerifyPage() {
  const hazards = useAppStore((s) => s.hazards)
  const auditLog = useAppStore((s) => s.auditLog)
  const staffProfile = useAppStore((s) => s.staffProfile)
  const reviewHazard = useAppStore((s) => s.reviewHazard)

  const [tab, setTab] = useState<'pending' | 'confirmed' | 'history'>('pending')
  const [error, setError] = useState<string | null>(null)

  if (staffProfile?.role !== 'verifier') {
    return (
      <div className="animate-fade-up mx-auto max-w-lg p-4 py-12 sm:p-6">
        <div className="glass p-8 text-center sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-500/25 to-rose-500/20 ring-1 ring-amber-400/40">
            <Lock className="h-8 w-8 text-amber-300" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-xl font-extrabold text-white">Verifier Role Required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Row Level Security ensures only authenticated verifiers can confirm, reject, or clear
            hazards — hiding a button is never the security model.
          </p>
          <Link to="/login" className="btn btn-primary mt-6">
            Go to Staff Sign-In →
          </Link>
        </div>
      </div>
    )
  }

  const pendingList = hazards.filter((h) => h.status === 'pending')
  const confirmedList = hazards.filter((h) => h.status === 'confirmed')
  const historyList = hazards.filter((h) => h.status === 'rejected' || h.status === 'cleared')

  const displayed =
    tab === 'pending' ? pendingList : tab === 'confirmed' ? confirmedList : historyList

  const tabs: Array<{ key: 'pending' | 'confirmed' | 'history'; label: string; count: number }> = [
    { key: 'pending', label: 'Pending', count: pendingList.length },
    { key: 'confirmed', label: 'Confirmed', count: confirmedList.length },
    { key: 'history', label: 'Cleared / Rejected', count: historyList.length },
  ]

  return (
    <div className="animate-fade-up mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 md:pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-cyan-300">Official Verification Queue</p>
          <h1 className="page-title mt-1.5 flex items-center gap-2.5">
            <ClipboardCheck className="h-7 w-7 shrink-0 text-cyan-300" aria-hidden="true" />
            Hazard Moderation
          </h1>
          <p className="page-subtitle">
            Confirm a hazard and every citizen&apos;s route recalculates in real time. Clear it and
            the shorter path returns instantly.
          </p>
        </div>

        <div className="segmented overflow-x-auto" role="tablist" aria-label="Hazard queue">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className="segmented-btn shrink-0"
              data-active={tab === t.key}
            >
              {t.label}
              <span
                className={`inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold ${
                  tab === t.key ? 'bg-black/25 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {displayed.length === 0 ? (
        <div className="glass animate-scale-in p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/12 ring-1 ring-emerald-400/30">
            <ClipboardCheck className="h-6 w-6 text-emerald-300" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-base font-bold text-white">Queue clear</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            No hazards here right now. New citizen reports will appear in Pending the moment they arrive.
          </p>
        </div>
      ) : (
        <div className="space-y-4" key={tab}>
          {displayed.map((h) => (
            <HazardReviewCard
              key={h.id}
              hazard={h}
              onReview={async (id, status, sev, edge) => {
                setError(null)
                try {
                  await reviewHazard(id, status, sev, edge)
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Review failed')
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Audit Log */}
      <section className="glass p-5" aria-label="Audit log">
        <h2 className="flex items-center gap-2.5 font-display text-sm font-extrabold text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/6 ring-1 ring-white/10">
            <History className="h-4 w-4 text-slate-300" aria-hidden="true" />
          </span>
          Verification &amp; Stock Audit Log
        </h2>
        {auditLog.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No audit events recorded in this session yet — every review and stock change is logged here.
          </p>
        ) : (
          <ol className="mt-4 max-h-52 space-y-1 overflow-y-auto pr-1">
            {auditLog.map((entry) => (
              <li
                key={entry.id}
                className="glass-flat flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <span className="truncate font-mono text-slate-200">{entry.action}</span>
                <span className="shrink-0 font-mono text-slate-500">
                  {new Date(entry.at).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
