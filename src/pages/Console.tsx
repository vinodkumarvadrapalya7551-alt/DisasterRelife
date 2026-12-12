import {
  BedDouble,
  CheckCircle2,
  HeartPulse,
  Loader2,
  Lock,
  Minus,
  Package,
  Plus,
  Power,
  Save,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'

function StepperField({
  id,
  label,
  icon,
  value,
  onChange,
}: {
  id: string
  label: string
  icon: React.ReactNode
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label flex items-center gap-1.5">
        {icon}
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={value <= 0}
          className="icon-btn disabled:opacity-35"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          min={0}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="input flex-1 text-center font-mono text-base font-bold"
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="icon-btn"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function ConsolePage() {
  const shelters = useAppStore((s) => s.shelters)
  const staffProfile = useAppStore((s) => s.staffProfile)
  const changeBeds = useAppStore((s) => s.changeBeds)
  const updateStock = useAppStore((s) => s.updateStock)

  const assignedShelter = shelters.find((s) => s.id === staffProfile?.shelter_id) ?? null

  const [foodPackets, setFoodPackets] = useState(assignedShelter?.food_packets ?? 0)
  const [medicalKits, setMedicalKits] = useState(assignedShelter?.medical_kits ?? 0)
  const [isOpen, setIsOpen] = useState(assignedShelter?.is_open ?? true)
  const [busy, setBusy] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (assignedShelter) {
      setFoodPackets(assignedShelter.food_packets)
      setMedicalKits(assignedShelter.medical_kits)
      setIsOpen(assignedShelter.is_open)
    }
  }, [assignedShelter])

  if (staffProfile?.role !== 'shelter_admin' || !assignedShelter) {
    return (
      <div className="animate-fade-up mx-auto max-w-lg p-4 py-12 sm:p-6">
        <div className="glass p-8 text-center sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 ring-1 ring-emerald-400/40">
            <Lock className="h-8 w-8 text-emerald-300" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-xl font-extrabold text-white">Shelter Admin Access Required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Only a shelter&apos;s assigned admin can atomically adjust bed occupancy, stock counts,
            and open/closed status.
          </p>
          <Link to="/login" className="btn btn-primary mt-6">
            Go to Staff Sign-In →
          </Link>
        </div>
      </div>
    )
  }

  const freeBeds = assignedShelter.beds_total - assignedShelter.beds_used
  const pct =
    assignedShelter.beds_total > 0
      ? Math.round((assignedShelter.beds_used / assignedShelter.beds_total) * 100)
      : 100

  const handleDelta = async (delta: number) => {
    setError(null)
    setBusy(true)
    try {
      await changeBeds(assignedShelter.id, delta)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update occupancy')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await updateStock(assignedShelter.id, foodPackets, medicalKits, isOpen)
      setSavedNotice(true)
      setTimeout(() => setSavedNotice(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save stock')
    } finally {
      setBusy(false)
    }
  }

  const releaseBtn =
    'btn btn-ghost min-h-12 w-full border-white/12 bg-black/25 text-slate-100 hover:bg-white/8'
  const occupyBtn =
    'btn min-h-12 w-full text-slate-950 shadow-lg hover:brightness-110'

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-5 p-4 pb-24 sm:p-6 md:pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-emerald-300">Shelter Admin Console</p>
          <h1 className="page-title mt-1.5">{assignedShelter.name}</h1>
          <p className="page-subtitle">Live occupancy feeds citizen routing the instant you save.</p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold tracking-wide uppercase ring-1 ${
            assignedShelter.is_open && freeBeds > 0
              ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/40'
              : 'bg-rose-500/15 text-rose-300 ring-rose-400/40'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${assignedShelter.is_open && freeBeds > 0 ? 'bg-emerald-400' : 'bg-rose-400'}`} aria-hidden="true" />
          {!assignedShelter.is_open ? 'Closed' : freeBeds === 0 ? 'Full · 0 free' : `${freeBeds} beds open`}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Atomic Bed Occupancy Card */}
      <section className="glass relative space-y-5 overflow-hidden p-5 sm:p-6" aria-label="Bed occupancy">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 to-emerald-400" aria-hidden="true" />
        <div className="flex flex-wrap items-start justify-between gap-3 pt-1">
          <h2 className="flex items-center gap-2.5 font-display text-base font-extrabold text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/30">
              <BedDouble className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            </span>
            Live Bed Occupancy
          </h2>
          <div className="text-right">
            <span className="font-display text-2xl font-extrabold text-white">
              {assignedShelter.beds_used}
              <span className="text-slate-500">/{assignedShelter.beds_total}</span>
            </span>
            <span className="block text-[10px] font-bold tracking-widest text-slate-500 uppercase">beds used</span>
          </div>
        </div>

        <div>
          <div className="capacity-bar h-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Occupancy">
            <div
              className={`capacity-fill ${
                freeBeds === 0
                  ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                  : freeBeds < 10
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400'
                    : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
              }`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-slate-500">
            <span>{pct}% full</span>
            <span>{freeBeds} free</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <button
            type="button"
            disabled={busy || assignedShelter.beds_used < 5}
            onClick={() => void handleDelta(-5)}
            className={releaseBtn}
          >
            <Minus className="h-4 w-4" aria-hidden="true" /> 5 Beds Free
          </button>
          <button
            type="button"
            disabled={busy || assignedShelter.beds_used < 1}
            onClick={() => void handleDelta(-1)}
            className={releaseBtn}
          >
            <Minus className="h-4 w-4" aria-hidden="true" /> 1 Bed Free
          </button>
          <button
            type="button"
            disabled={busy || freeBeds < 1}
            onClick={() => void handleDelta(1)}
            className={`${occupyBtn} bg-gradient-to-r from-amber-400 to-amber-500`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> 1 Occupied
          </button>
          <button
            type="button"
            disabled={busy || freeBeds < 5}
            onClick={() => void handleDelta(5)}
            className={`${occupyBtn} bg-gradient-to-r from-rose-500 to-orange-500 text-white`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> 5 Occupied
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-400">
          <span className="max-w-md leading-relaxed">
            Atomic delta updates with a strict 0…total check — over-booking is impossible, even with
            simultaneous updates.
          </span>
          {freeBeds > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelta(freeBeds)}
              className="inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-rose-300 underline decoration-rose-400/50 underline-offset-4 transition hover:text-rose-200"
            >
              Mark shelter full (+{freeBeds})
            </button>
          )}
        </div>
      </section>

      {/* Food, Medical Stock & Open/Closed Status */}
      <form onSubmit={handleSaveStock} className="glass space-y-5 p-5 sm:p-6">
        <h2 className="font-display text-base font-extrabold text-white">Supplies &amp; Intake Status</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StepperField
            id="food-packets"
            label="Food Packets"
            icon={<Package className="h-4 w-4 text-amber-300" aria-hidden="true" />}
            value={foodPackets}
            onChange={setFoodPackets}
          />
          <StepperField
            id="medical-kits"
            label="Medical Kits"
            icon={<HeartPulse className="h-4 w-4 text-rose-300" aria-hidden="true" />}
            value={medicalKits}
            onChange={setMedicalKits}
          />
        </div>

        <div className="glass-flat flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ring-1 ${isOpen ? 'bg-emerald-500/15 ring-emerald-400/30' : 'bg-rose-500/15 ring-rose-400/30'}`}>
              <Power className={`h-5 w-5 ${isOpen ? 'text-emerald-300' : 'text-rose-300'}`} aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-bold text-white">Accepting Evacuees</div>
              <div className="text-xs text-slate-400">
                Closed shelters are skipped by the routing engine immediately.
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <span className={`font-display text-xs font-extrabold tracking-wider ${isOpen ? 'text-emerald-300' : 'text-rose-300'}`} aria-live="polite">
              {isOpen ? 'OPEN' : 'CLOSED'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isOpen}
              aria-label="Accepting evacuees"
              onClick={() => setIsOpen((v) => !v)}
              className={`relative h-9 w-16 shrink-0 rounded-full transition-colors duration-300 ${
                isOpen ? 'bg-gradient-to-r from-emerald-500 to-cyan-500' : 'bg-rose-500/80'
              }`}
            >
              <span
                className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-all duration-300 ${
                  isOpen ? 'left-8' : 'left-1'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Save Stock &amp; Status
          </button>

          {savedNotice && (
            <span role="status" className="animate-scale-in inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Saved &amp; pushed to live routing
            </span>
          )}
        </div>
      </form>
    </div>
  )
}
