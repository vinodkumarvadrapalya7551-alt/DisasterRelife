import { ShieldCheck, X } from 'lucide-react'
import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { OfflineBanner } from './components/OfflineBanner'
import { ConsolePage } from './pages/Console'
import { CwcFloodWatchPage } from './pages/CwcFloodWatch'
import { LoginPage } from './pages/Login'
import { MapPage } from './pages/Map'
import { ReportPage } from './pages/Report'
import { SheltersPage } from './pages/Shelters'
import { VerifyPage } from './pages/Verify'
import { useAppStore } from './store/useAppStore'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[#060a13] px-6">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="pulse-ring absolute inset-0 rounded-3xl bg-cyan-500/20" aria-hidden="true" />
        <span className="absolute inset-0 rounded-3xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/25 ring-1 ring-cyan-400/40" aria-hidden="true" />
        <ShieldCheck className="relative h-10 w-10 text-cyan-300" aria-hidden="true" />
      </div>
      <div className="text-center">
        <p className="font-display text-xl font-extrabold tracking-tight text-white">DisasterRelife</p>
        <p className="mt-1 text-sm text-slate-400">Loading Hubballi live snapshot…</p>
      </div>
      <div className="h-1.5 w-52 overflow-hidden rounded-full bg-white/8" role="progressbar" aria-label="Loading">
        <div
          className="h-full w-16 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
          style={{ animation: 'splash-bar 1.2s ease-in-out infinite' }}
        />
      </div>
    </div>
  )
}

function ToastBanner() {
  const toastMessage = useAppStore((s) => s.toastMessage)
  const clearToast = useAppStore((s) => s.clearToast)

  useEffect(() => {
    if (!toastMessage) return
    const t = setTimeout(() => clearToast(), 4500)
    return () => clearTimeout(t)
  }, [toastMessage, clearToast])

  if (!toastMessage) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed right-4 bottom-24 z-50 w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0a101d]/95 shadow-glass backdrop-blur-xl md:bottom-4"
      key={toastMessage}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/30">
          <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
        </span>
        <p className="flex-1 text-xs leading-relaxed font-medium text-slate-100">{toastMessage}</p>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div
        className="h-0.5 origin-left bg-gradient-to-r from-emerald-400 to-cyan-400"
        style={{ animation: 'toastbar 4.5s linear forwards' }}
        aria-hidden="true"
      />
    </div>
  )
}

function Footer() {
  const { pathname } = useLocation()
  if (pathname === '/') return null
  return (
    <footer className="border-t border-white/6 px-4 py-6 pb-28 text-center md:pb-6">
      <p className="text-xs text-slate-500">
        <span className="font-semibold text-slate-400">DisasterRelife</span> · PS06 Flood-Safe Shelter
        Navigator · Hubballi — demo data is synthetic; in a real emergency call{' '}
        <a href="tel:112" className="font-semibold text-cyan-300 hover:underline">
          112
        </a>
        .
      </p>
    </footer>
  )
}

function Shell() {
  const initialize = useAppStore((s) => s.initialize)
  const initialized = useAppStore((s) => s.initialized)

  useEffect(() => {
    let cleanup: (() => void) | undefined
    let cancelled = false
    void initialize().then((fn) => {
      if (cancelled) {
        fn()
      } else {
        cleanup = fn
      }
    })
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [initialize])

  if (!initialized) return <SplashScreen />

  return (
    <div className="relative min-h-dvh bg-[#060a13] font-sans text-slate-100">
      {/* ambient premium background: aurora glows + faint grid, fixed behind everything */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute top-1/3 -left-40 h-80 w-80 rounded-full bg-emerald-500/8 blur-[100px]" />
        <div className="absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-sky-600/8 blur-[110px]" />
        <div
          className="absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_75%_55%_at_50%_0%,black,transparent)]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(148,163,184,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.055) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
      </div>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-cyan-500 focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <div className="relative">
        <Navbar />
        <OfflineBanner />
        <main id="main-content" tabIndex={-1} className="outline-none">
          <Routes>
            <Route path="/" element={<MapPage />} />
            <Route path="/report" element={<ReportPage />} />
            <Route path="/shelters" element={<SheltersPage />} />
            <Route path="/cwc" element={<CwcFloodWatchPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/verify" element={<VerifyPage />} />
            <Route path="/console" element={<ConsolePage />} />
          </Routes>
        </main>
        <Footer />
      </div>
      <ToastBanner />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Shell />
    </BrowserRouter>
  )
}
