import {
  AlertTriangle,
  Building2,
  ClipboardCheck,
  LogIn,
  LogOut,
  Map as MapIcon,
  Radar,
  Shield,
  SlidersHorizontal,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'

interface NavItem {
  to: string
  label: string
  mobileLabel?: string
  shortLabel?: boolean
  icon: typeof MapIcon
  end?: boolean
}

export function Navbar() {
  const hazards = useAppStore((s) => s.hazards)
  const staffProfile = useAppStore((s) => s.staffProfile)
  const signOut = useAppStore((s) => s.signOut)
  const { pathname } = useLocation()

  const pendingCount = hazards.filter((h) => h.status === 'pending').length

  const items: NavItem[] = [
    { to: '/', label: 'Map', icon: MapIcon, end: true },
    { to: '/report', label: 'Report', icon: AlertTriangle },
    { to: '/shelters', label: 'Shelters', icon: Building2 },
    { to: '/cwc', label: 'Flood Watch', mobileLabel: 'CWC', shortLabel: true, icon: Radar },
    { to: '/verify', label: 'Verify', icon: ClipboardCheck },
    { to: '/console', label: 'Console', icon: SlidersHorizontal },
  ]

  const isActive = (item: NavItem) =>
    item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)

  const badge = (count: number) =>
    count > 0 ? (
      <span className="ml-0.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 font-mono text-[10px] font-bold text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.5)]">
        {count}
      </span>
    ) : null

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#060a13]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5">
          <Link to="/" className="group flex min-h-11 items-center gap-3" aria-label="DisasterRelife home">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/25 ring-1 ring-cyan-400/40 transition group-hover:ring-cyan-300/60">
              <Shield className="h-5.5 w-5.5 text-cyan-300" aria-hidden="true" />
              <span className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full border-2 border-[#060a13] bg-emerald-400" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-extrabold tracking-tight text-white">
                Disaster<span className="text-cyan-300">Relife</span>
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase sm:block">
                PS06 · Flood-Safe Navigator
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  data-active={isActive(item)}
                  className="nav-link"
                  title={item.shortLabel ? item.label : undefined}
                  aria-label={item.shortLabel ? item.label : undefined}
                  aria-current={isActive(item) ? 'page' : undefined}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className={item.shortLabel ? 'hidden xl:inline' : undefined}>{item.label}</span>
                  {item.to === '/verify' && badge(pendingCount)}
                </NavLink>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            {staffProfile ? (
              <>
                <span className="hidden items-center gap-2 rounded-full bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30 sm:inline-flex">
                  <span className="live-dot" aria-hidden="true" />
                  {staffProfile.role === 'verifier' ? 'Verifier' : 'Shelter Admin'}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="btn btn-ghost btn-sm hidden md:inline-flex"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
                <Link
                  to="/login"
                  className="icon-btn md:hidden"
                  aria-label="Staff account"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 font-display text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                    {staffProfile.role === 'verifier' ? 'V' : 'A'}
                  </span>
                </Link>
              </>
            ) : (
              <Link to="/login" className="btn btn-ghost btn-sm">
                <LogIn className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <span className="hidden sm:inline">Staff Sign-In</span>
                <span className="sm:hidden">Sign-In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile thumb navigation — primary destinations within one-handed reach */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-white/10 bg-[#070c16]/92 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl md:hidden"
        aria-label="Primary mobile"
      >
        {items.map((item) => {
          const Icon = item.icon
          const active = isActive(item)
          return (
            <Link
              key={item.to}
              to={item.to}
              data-active={active}
              className="bottom-nav-link"
              aria-current={active ? 'page' : undefined}
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.to === '/verify' && pendingCount > 0 && (
                  <span className="absolute -top-1.5 -right-3 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9px] font-bold text-slate-950">
                    {pendingCount}
                  </span>
                )}
              </span>
              {item.mobileLabel ?? item.label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
