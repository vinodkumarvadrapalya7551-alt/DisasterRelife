import { CloudOff, Database, RefreshCw, RotateCcw, UploadCloud, Wifi } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'never'
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return iso
  }
}

export function OfflineBanner() {
  const isOnline = useAppStore((s) => s.isOnline)
  const lastSyncedAt = useAppStore((s) => s.lastSyncedAt)
  const outbox = useAppStore((s) => s.outbox)
  const backendMode = useAppStore((s) => s.backendMode)
  const syncNow = useAppStore((s) => s.syncNow)
  const resetDemoData = useAppStore((s) => s.resetDemoData)

  return (
    <div
      role="status"
      className={`border-b text-xs transition-colors duration-300 ${
        isOnline
          ? 'border-white/6 bg-white/[0.015] text-slate-400'
          : 'border-amber-400/25 bg-gradient-to-r from-amber-500/12 via-amber-500/8 to-transparent text-amber-100'
      }`}
    >
      <div className="mx-auto flex min-h-9 max-w-[1440px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <span className="live-dot" aria-hidden="true" />
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline — cached data only
            </span>
          )}

          <span className="hidden text-slate-600 sm:inline" aria-hidden="true">·</span>
          <span className="text-slate-400">
            Updated{' '}
            <span className="font-mono font-medium text-slate-200">{formatRelativeTime(lastSyncedAt)}</span>
          </span>

          {outbox.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 font-medium text-sky-200 ring-1 ring-sky-400/30">
              <UploadCloud className="h-3 w-3" aria-hidden="true" />
              {outbox.length} queued report{outbox.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 sm:inline-flex ${
              backendMode === 'supabase'
                ? 'bg-emerald-500/12 text-emerald-300 ring-emerald-400/25'
                : 'bg-indigo-500/12 text-indigo-300 ring-indigo-400/25'
            }`}
            title={
              backendMode === 'supabase'
                ? 'Connected to live Supabase Postgres & Realtime'
                : 'Using local IndexedDB + multi-tab BroadcastChannel demo backend (add .env.local for Supabase)'
            }
          >
            <Database className="h-3 w-3" aria-hidden="true" />
            {backendMode === 'supabase' ? 'Supabase Live' : 'Local Demo Backend'}
          </span>

          {isOnline && (
            <button
              type="button"
              onClick={() => void syncNow()}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-300 transition hover:bg-white/8 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Sync
            </button>
          )}

          {backendMode === 'local-demo' && (
            <button
              type="button"
              onClick={() => void resetDemoData()}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-300 transition hover:bg-white/8 hover:text-white"
              title="Restore initial seeded Hubballi shelters and hazards"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset Demo
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
