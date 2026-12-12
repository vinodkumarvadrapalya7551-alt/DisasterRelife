import {
  BedDouble,
  Building2,
  Check,
  HeartPulse,
  Minus,
  Package,
  PhoneCall,
  Plus,
  Radio,
  Search,
  Send,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useAppStore } from '../store/useAppStore'

export function SheltersPage() {
  const shelters = useAppStore((s) => s.shelters)
  const contacts = useAppStore((s) => s.contacts)
  const sosPings = useAppStore((s) => s.sosPings)
  const lastSyncedAt = useAppStore((s) => s.lastSyncedAt)
  const isOnline = useAppStore((s) => s.isOnline)
  const sendSyntheticSos = useAppStore((s) => s.sendSyntheticSos)

  const [query, setQuery] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(false)

  const [sosHeadcount, setSosHeadcount] = useState(2)
  const [sosMedical, setSosMedical] = useState('')
  const [sosNote, setSosNote] = useState('')
  const [sosSent, setSosSent] = useState(false)

  const filtered = shelters.filter((s) => {
    const free = s.beds_total - s.beds_used
    if (onlyAvailable && (!s.is_open || free <= 0)) return false
    if (query.trim() && !s.name.toLowerCase().includes(query.toLowerCase())) return false
    return true
  })

  const openCount = shelters.filter((s) => s.is_open).length
  const bedsFree = shelters.reduce(
    (sum, s) => sum + (s.is_open ? Math.max(0, s.beds_total - s.beds_used) : 0),
    0
  )
  const lowStockCount = shelters.filter(
    (s) => s.is_open && s.beds_total - s.beds_used > 0 && s.beds_total - s.beds_used < 10
  ).length

  const handleSosSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await sendSyntheticSos(sosHeadcount, sosMedical, sosNote)
    setSosMedical('')
    setSosNote('')
    setSosSent(true)
    setTimeout(() => setSosSent(false), 3500)
  }

  const resetFilters = () => {
    setQuery('')
    setOnlyAvailable(false)
  }

  return (
    <div className="animate-fade-up mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 md:pb-6">
      <div>
        <p className="eyebrow text-emerald-300">Offline-Cached Directory</p>
        <h1 className="page-title mt-1.5">Shelters &amp; Emergency Contacts</h1>
        <p className="page-subtitle">
          Works in airplane mode from the IndexedDB snapshot
          {lastSyncedAt ? (
            <>
              {' '}· last updated{' '}
              <span className="font-mono text-slate-300">
                {new Date(lastSyncedAt).toLocaleTimeString()}
              </span>
            </>
          ) : null}
          {!isOnline ? <span className="font-semibold text-amber-300"> · cached offline view</span> : null}.
        </p>
      </div>

      {/* Situation KPIs */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="glass-flat flex items-center gap-3 p-3.5 sm:p-4">
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-400/30 sm:flex">
            <Building2 className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-lg leading-none font-extrabold text-white sm:text-xl">
              {openCount}<span className="text-slate-500">/{shelters.length}</span>
            </div>
            <div className="mt-1 truncate text-[10px] font-bold tracking-widest text-slate-500 uppercase">Shelters open</div>
          </div>
        </div>
        <div className="glass-flat flex items-center gap-3 p-3.5 sm:p-4">
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/30 sm:flex">
            <BedDouble className="h-5 w-5 text-cyan-300" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-lg leading-none font-extrabold text-white sm:text-xl">{bedsFree}</div>
            <div className="mt-1 truncate text-[10px] font-bold tracking-widest text-slate-500 uppercase">Beds free</div>
          </div>
        </div>
        <div className="glass-flat flex items-center gap-3 p-3.5 sm:p-4">
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 ring-1 ring-amber-400/30 sm:flex">
            <TriangleAlert className="h-5 w-5 text-amber-300" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-lg leading-none font-extrabold text-white sm:text-xl">{lowStockCount}</div>
            <div className="mt-1 truncate text-[10px] font-bold tracking-widest text-slate-500 uppercase">Filling fast</div>
          </div>
        </div>
      </div>

      {/* Search + filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Hubballi shelters…"
            aria-label="Search shelters"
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
        <button
          type="button"
          aria-pressed={onlyAvailable}
          onClick={() => setOnlyAvailable((v) => !v)}
          className={`btn ${onlyAvailable ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-200' : 'btn-ghost'}`}
        >
          {onlyAvailable && <Check className="h-4 w-4" aria-hidden="true" />}
          {onlyAvailable ? 'Open w/ Beds Only' : 'Show Available Only'}
        </button>
      </div>

      {/* Shelters grid */}
      {filtered.length === 0 ? (
        <div className="glass animate-scale-in p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
            <Search className="h-6 w-6 text-slate-400" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-base font-bold text-white">No shelters match</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            Nothing fits “{query}”{onlyAvailable ? ' with free beds' : ''}. Try a different name or
            show every shelter.
          </p>
          <button type="button" onClick={resetFilters} className="btn btn-primary btn-sm mt-4">
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s, i) => {
            const free = Math.max(0, s.beds_total - s.beds_used)
            const pct = s.beds_total > 0 ? Math.round((s.beds_used / s.beds_total) * 100) : 100
            const isFullOrClosed = !s.is_open || free === 0

            return (
              <article
                key={s.id}
                className={`glass card-hover animate-fade-up flex flex-col justify-between p-5 ${
                  isFullOrClosed ? 'opacity-75 saturate-50' : ''
                }`}
                style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/12 ring-1 ring-cyan-400/25">
                        <Building2 className="h-4.5 w-4.5 text-cyan-300" aria-hidden="true" />
                      </span>
                      <h2 className="truncate font-display text-[15px] font-bold text-white">{s.name}</h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide uppercase ring-1 ${
                        !s.is_open
                          ? 'bg-rose-500/18 text-rose-300 ring-rose-400/35'
                          : free === 0
                            ? 'bg-white/8 text-slate-300 ring-white/15'
                            : free < 10
                              ? 'bg-amber-500/18 text-amber-300 ring-amber-400/35'
                              : 'bg-emerald-500/18 text-emerald-300 ring-emerald-400/35'
                      }`}
                    >
                      {!s.is_open ? 'Closed' : free === 0 ? 'Full' : `${free} free`}
                    </span>
                  </div>

                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                        Occupancy
                      </span>
                      <span className="font-mono font-semibold text-slate-200">
                        {s.beds_used}/{s.beds_total} <span className="text-slate-500">({pct}%)</span>
                      </span>
                    </div>
                    <div className="capacity-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name} occupancy`}>
                      <div
                        className={`capacity-fill ${
                          !s.is_open || free === 0
                            ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                            : free < 10
                              ? 'bg-gradient-to-r from-amber-400 to-orange-400'
                              : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="glass-flat flex items-center gap-2.5 px-3 py-2.5">
                      <Package className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                      <div>
                        <div className="text-[10px] font-medium text-slate-500">Food packets</div>
                        <div className="font-mono text-sm font-bold text-white">{s.food_packets}</div>
                      </div>
                    </div>
                    <div className="glass-flat flex items-center gap-2.5 px-3 py-2.5">
                      <HeartPulse className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                      <div>
                        <div className="text-[10px] font-medium text-slate-500">Medical kits</div>
                        <div className="font-mono text-sm font-bold text-white">{s.medical_kits}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-white/6 pt-3 text-[11px] text-slate-500">
                  Node <span className="font-mono text-slate-400">{s.node_id}</span> · Updated{' '}
                  {new Date(s.updated_at).toLocaleTimeString()}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Emergency Contacts + Optional Synthetic SOS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="glass p-5 sm:p-6" aria-label="Emergency contacts">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 font-display text-base font-extrabold text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 ring-1 ring-rose-400/30">
                <PhoneCall className="h-4.5 w-4.5 text-rose-300" aria-hidden="true" />
              </span>
              Emergency Contacts
            </h2>
            <span className="rounded-full bg-white/6 px-2.5 py-1 text-[10px] font-bold tracking-wide text-slate-300 uppercase ring-1 ring-white/10">
              Synthetic / Demo Data
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Cached offline for immediate access when no safe route is available. Tap a number to call.
          </p>

          <div className="mt-4 space-y-1.5">
            {contacts.map((c) => (
              <a
                key={c.id}
                href={`tel:${c.phone}`}
                className="group flex min-h-12 items-center gap-3 rounded-2xl border border-transparent px-3 transition hover:border-white/10 hover:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 ring-1 ring-rose-400/25 transition group-hover:bg-rose-500/20">
                  <PhoneCall className="h-4 w-4 text-rose-300" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-200">{c.name}</span>
                <span className="shrink-0 rounded-lg bg-black/35 px-2.5 py-1.5 font-mono text-xs font-bold text-cyan-300 ring-1 ring-white/10">
                  {c.phone}
                </span>
              </a>
            ))}
          </div>
        </section>

        {/* Optional SOS Pin (Simulated Dispatch) */}
        <section
          className="glass relative overflow-hidden border-amber-400/25 p-5 sm:p-6"
          aria-label="SOS pin, simulated dispatch"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-rose-400" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <h2 className="flex items-center gap-2.5 font-display text-base font-extrabold text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 ring-1 ring-amber-400/30">
                <Radio className="h-4.5 w-4.5 text-amber-300" aria-hidden="true" />
              </span>
              SOS Pin &amp; Volunteer Dispatch
            </h2>
            <span className="rounded-full bg-amber-500/18 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase ring-1 ring-amber-400/35">
              Simulated · Synthetic
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Emergency dispatch is simulated locally for demo evaluation — no real responders are contacted.
          </p>

          <form onSubmit={handleSosSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="field-label" id="sos-headcount-label">Headcount</span>
                <div className="glass-flat flex items-center justify-between gap-1 rounded-2xl p-1" role="group" aria-labelledby="sos-headcount-label">
                  <button
                    type="button"
                    onClick={() => setSosHeadcount((v) => Math.max(1, v - 1))}
                    disabled={sosHeadcount <= 1}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 transition hover:bg-white/12 disabled:opacity-35"
                    aria-label="Decrease headcount"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="font-display text-base font-extrabold text-white" aria-live="polite">{sosHeadcount}</span>
                  <button
                    type="button"
                    onClick={() => setSosHeadcount((v) => Math.min(50, v + 1))}
                    disabled={sosHeadcount >= 50}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 transition hover:bg-white/12 disabled:opacity-35"
                    aria-label="Increase headcount"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="sos-medical" className="field-label">Medical Needs</label>
                <input
                  id="sos-medical"
                  type="text"
                  value={sosMedical}
                  onChange={(e) => setSosMedical(e.target.value)}
                  placeholder="e.g., Insulin, wheelchair"
                  className="input"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sos-note" className="field-label">Location Note</label>
              <input
                id="sos-note"
                type="text"
                value={sosNote}
                onChange={(e) => setSosNote(e.target.value)}
                placeholder="Landmark or floor level…"
                className="input"
              />
            </div>
            <button
              type="submit"
              className="btn w-full bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_8px_28px_-8px_rgba(245,158,11,0.55)] hover:brightness-110"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Simulated SOS Pin
            </button>
            {sosSent && (
              <p role="status" className="animate-scale-in flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Check className="h-4 w-4" aria-hidden="true" />
                [Synthetic Demo] SOS recorded in the simulated volunteer dispatch queue.
              </p>
            )}
          </form>

          {sosPings.length > 0 && (
            <div className="mt-5 space-y-2 border-t border-white/8 pt-4">
              <div className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">
                Recent Simulated Dispatches
              </div>
              {sosPings.slice(0, 3).map((p) => (
                <div key={p.id} className="glass-flat p-3 text-xs text-slate-300">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-amber-200">
                    <span>{p.headcount} person{p.headcount === 1 ? '' : 's'} · {p.medicalNeeds}</span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
                      SIMULATED
                    </span>
                  </div>
                  <div className="mt-1 text-slate-400">{p.note}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
