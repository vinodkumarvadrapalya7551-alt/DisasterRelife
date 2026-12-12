import {
  ArrowRight,
  BedDouble,
  Building2,
  ClipboardCheck,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isSupabaseConfigured } from '../data/supabase'
import { useAppStore } from '../store/useAppStore'

export function LoginPage() {
  const navigate = useNavigate()
  const shelters = useAppStore((s) => s.shelters)
  const staffProfile = useAppStore((s) => s.staffProfile)
  const signInStaff = useAppStore((s) => s.signInStaff)
  const signInDemoStaff = useAppStore((s) => s.signInDemoStaff)
  const signOut = useAppStore((s) => s.signOut)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selectedShelterId, setSelectedShelterId] = useState(shelters[0]?.id ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openCount = shelters.filter((s) => s.is_open).length
  const bedsFree = shelters.reduce(
    (sum, s) => sum + (s.is_open ? Math.max(0, s.beds_total - s.beds_used) : 0),
    0
  )

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signInStaff(email, password)
      const profile = useAppStore.getState().staffProfile
      if (profile?.role === 'verifier') navigate('/verify')
      else if (profile?.role === 'shelter_admin') navigate('/console')
      else navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-fade-up mx-auto grid max-w-6xl items-stretch gap-5 p-4 pt-6 pb-24 sm:p-6 lg:grid-cols-[1.05fr_1fr] lg:py-10 md:pb-10">
      {/* Brand hero — desktop only, gives the sign-in a premium frame */}
      <aside className="glass relative hidden flex-col justify-between overflow-hidden p-8 lg:flex" aria-hidden="true">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 -left-16 h-64 w-64 rounded-full bg-cyan-500/18 blur-[80px]" />
          <div className="absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-emerald-500/16 blur-[90px]" />
        </div>
        <div className="relative">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/25 ring-1 ring-cyan-400/40">
            <ShieldCheck className="h-7 w-7 text-cyan-300" />
          </span>
          <h2 className="mt-6 font-display text-[32px] leading-[1.12] font-extrabold tracking-tight text-white">
            Safe routes through
            <br />
            <span className="bg-gradient-to-r from-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              flooded streets.
            </span>
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
            Verified hazards, live shelter capacity, and hazard-avoiding routing for Hubballi —
            built to keep working when the network doesn&apos;t.
          </p>
          <ul className="mt-7 space-y-3.5 text-sm text-slate-300">
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/12 ring-1 ring-cyan-400/25">
                <RouteIcon className="h-4.5 w-4.5 text-cyan-300" />
              </span>
              Dijkstra routing that skips blocked and full shelters
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 ring-1 ring-emerald-400/25">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-300" />
              </span>
              Official verification before any road closes
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 ring-1 ring-sky-400/25">
                <CloudOff className="h-4.5 w-4.5 text-sky-300" />
              </span>
              Offline-first: cached map, reports &amp; directory
            </li>
          </ul>
        </div>
        <div className="relative mt-10 flex gap-3">
          <span className="glass-flat inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-200">
            <Building2 className="h-4 w-4 text-emerald-300" />
            <span className="font-mono">{openCount}</span> shelters open
          </span>
          <span className="glass-flat inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-200">
            <BedDouble className="h-4 w-4 text-cyan-300" />
            <span className="font-mono">{bedsFree}</span> beds free now
          </span>
        </div>
      </aside>

      {/* Sign-in card */}
      <div className="glass p-6 sm:p-8">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/40">
            <KeyRound className="h-6 w-6 text-cyan-300" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-white">Staff Sign-In</h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Verifier &amp; Shelter Admin access · No public staff sign-up
            </p>
          </div>
        </div>

        {staffProfile && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/12 p-3.5 text-xs text-emerald-100">
            <span className="inline-flex items-center gap-2">
              <span className="live-dot" aria-hidden="true" />
              Signed in as <strong>{staffProfile.role.replace('_', ' ')}</strong>
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="btn btn-ghost btn-sm shrink-0"
            >
              Sign out
            </button>
          </div>
        )}

        {isSupabaseConfigured ? (
          <form onSubmit={handleSupabaseLogin} className="mt-7 space-y-5">
            <div>
              <label htmlFor="staff-email" className="field-label">Staff Email</label>
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="verifier@hubballi.org"
                className="input"
              />
            </div>

            <div>
              <label htmlFor="staff-password" className="field-label">Password</label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-1 flex h-10 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              )}
              {loading ? 'Signing in…' : 'Sign In with Supabase Auth'}
            </button>
          </form>
        ) : (
          <div className="mt-7 space-y-4">
            <div className="rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-4 text-xs">
              <div className="flex items-center gap-2 font-display text-[13px] font-bold text-indigo-200">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Local Demo Backend Active
              </div>
              <p className="mt-1.5 leading-relaxed text-indigo-200/85">
                Add <code className="rounded bg-black/30 px-1 font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="rounded bg-black/30 px-1 font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>{' '}
                to <code className="rounded bg-black/30 px-1 font-mono">.env.local</code> for live Supabase
                Auth &amp; Row Level Security. For local evaluation, enter as a demo staff role:
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                signInDemoStaff('verifier')
                navigate('/verify')
              }}
              className="group glass-flat flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left transition hover:border-cyan-400/40 hover:bg-cyan-500/10"
            >
              <span className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/15 ring-1 ring-cyan-400/35">
                  <ClipboardCheck className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-display text-sm font-bold text-white">Enter as Hazard Verifier</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
                    Confirm / reject reports, set severity &amp; road segment, clear resolved hazards
                  </span>
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-cyan-300 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </button>

            <div className="glass-flat space-y-3.5 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-400/35">
                  <Building2 className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-display text-sm font-bold text-white">Enter as Shelter Admin</span>
                  <span className="mt-0.5 block text-xs text-slate-400">Choose which shelter you administer</span>
                </span>
              </div>
              <label htmlFor="demo-shelter" className="sr-only">Assigned shelter</label>
              <select
                id="demo-shelter"
                value={selectedShelterId}
                onChange={(e) => setSelectedShelterId(e.target.value)}
                className="select text-xs"
              >
                {shelters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.beds_total - s.beds_used} beds free)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  signInDemoStaff('shelter_admin', selectedShelterId)
                  navigate('/console')
                }}
                className="btn btn-primary w-full"
              >
                Open Assigned Shelter Console
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
