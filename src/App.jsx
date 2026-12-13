import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { OfflineBanner } from './components/OfflineBanner';
import { ReLifeChatbot } from './components/ReLifeChatbot';
import { ConsolePage } from './pages/Console';
import { CwcFloodWatchPage } from './pages/CwcFloodWatch';
import { LoginPage } from './pages/Login';
import { MapPage } from './pages/Map';
import { ReportPage } from './pages/Report';
import { ResponseDeskPage } from './pages/ResponseDesk';
import { SheltersPage } from './pages/Shelters';
import { VerifyPage } from './pages/Verify';
import { useAppStore } from './store/useAppStore';
function ScrollToTop() {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
    }, [pathname]);
    return null;
}
function SplashScreen() {
    return (_jsxs("div", { className: "flex min-h-dvh flex-col items-center justify-center gap-6 bg-[#060a13] px-6", children: [_jsxs("div", { className: "relative flex h-20 w-20 items-center justify-center", children: [_jsx("span", { className: "pulse-ring absolute inset-0 rounded-3xl bg-cyan-500/20", "aria-hidden": "true" }), _jsx("span", { className: "absolute inset-0 rounded-3xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/25 ring-1 ring-cyan-400/40", "aria-hidden": "true" }), _jsx(ShieldCheck, { className: "relative h-10 w-10 text-cyan-300", "aria-hidden": "true" })] }), _jsxs("div", { className: "text-center", children: [_jsx("p", { className: "font-display text-xl font-extrabold tracking-tight text-white", children: "DisasterRelife" }), _jsx("p", { className: "mt-1 text-sm text-slate-400", children: "Loading Hubballi live snapshot\u2026" })] }), _jsx("div", { className: "h-1.5 w-52 overflow-hidden rounded-full bg-white/8", role: "progressbar", "aria-label": "Loading", children: _jsx("div", { className: "h-full w-16 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400", style: { animation: 'splash-bar 1.2s ease-in-out infinite' } }) })] }));
}
function ToastBanner() {
    const toastMessage = useAppStore((s) => s.toastMessage);
    const clearToast = useAppStore((s) => s.clearToast);
    useEffect(() => {
        if (!toastMessage)
            return;
        const t = setTimeout(() => clearToast(), 4500);
        return () => clearTimeout(t);
    }, [toastMessage, clearToast]);
    if (!toastMessage)
        return null;
    return (_jsxs("div", { role: "status", "aria-live": "polite", className: "animate-toast-in fixed right-4 bottom-24 z-50 w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0a101d]/95 shadow-glass backdrop-blur-xl md:bottom-4", children: [_jsxs("div", { className: "flex items-start gap-3 px-4 py-3.5", children: [_jsx("span", { className: "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/30", children: _jsx(ShieldCheck, { className: "h-4 w-4 text-emerald-300", "aria-hidden": "true" }) }), _jsx("p", { className: "flex-1 text-xs leading-relaxed font-medium text-slate-100", children: toastMessage }), _jsx("button", { type: "button", onClick: clearToast, "aria-label": "Dismiss notification", className: "-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white", children: _jsx(X, { className: "h-4 w-4", "aria-hidden": "true" }) })] }), _jsx("div", { className: "h-0.5 origin-left bg-gradient-to-r from-emerald-400 to-cyan-400", style: { animation: 'toastbar 4.5s linear forwards' }, "aria-hidden": "true" })] }, toastMessage));
}
function Footer() {
    const { pathname } = useLocation();
    if (pathname === '/')
        return null;
    return (_jsx("footer", { className: "border-t border-white/6 px-4 py-6 pb-28 text-center md:pb-6", children: _jsxs("p", { className: "text-xs text-slate-500", children: [_jsx("span", { className: "font-semibold text-slate-400", children: "DisasterRelife" }), " \u00B7 PS06 Flood-Safe Shelter Navigator \u00B7 Hubballi \u2014 demo data is synthetic; in a real emergency call", ' ', _jsx("a", { href: "tel:112", className: "font-semibold text-cyan-300 hover:underline", children: "112" }), "."] }) }));
}
function Shell() {
    const initialize = useAppStore((s) => s.initialize);
    const initialized = useAppStore((s) => s.initialized);
    useEffect(() => {
        let cleanup;
        let cancelled = false;
        void initialize().then((fn) => {
            if (cancelled) {
                fn();
            }
            else {
                cleanup = fn;
            }
        });
        return () => {
            cancelled = true;
            cleanup?.();
        };
    }, [initialize]);
    if (!initialized)
        return _jsx(SplashScreen, {});
    return (_jsxs("div", { className: "relative min-h-dvh bg-[#060a13] font-sans text-slate-100", children: [_jsxs("div", { className: "pointer-events-none fixed inset-0 overflow-hidden", "aria-hidden": "true", children: [_jsx("div", { className: "absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" }), _jsx("div", { className: "absolute top-1/3 -left-40 h-80 w-80 rounded-full bg-emerald-500/8 blur-[100px]" }), _jsx("div", { className: "absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-sky-600/8 blur-[110px]" }), _jsx("div", { className: "absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_75%_55%_at_50%_0%,black,transparent)]", style: {
                            backgroundImage: 'linear-gradient(rgba(148,163,184,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.055) 1px, transparent 1px)',
                            backgroundSize: '44px 44px',
                        } })] }), _jsx("a", { href: "#main-content", className: "sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-cyan-500 focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-slate-950", children: "Skip to main content" }), _jsxs("div", { className: "relative", children: [_jsx(Navbar, {}), _jsx(OfflineBanner, {}), _jsx("main", { id: "main-content", tabIndex: -1, className: "outline-none", children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(MapPage, {}) }), _jsx(Route, { path: "/report", element: _jsx(ReportPage, {}) }), _jsx(Route, { path: "/shelters", element: _jsx(SheltersPage, {}) }), _jsx(Route, { path: "/cwc", element: _jsx(CwcFloodWatchPage, {}) }), _jsx(Route, { path: "/login", element: _jsx(LoginPage, {}) }), _jsx(Route, { path: "/verify", element: _jsx(VerifyPage, {}) }), _jsx(Route, { path: "/console", element: _jsx(ConsolePage, {}) }), _jsx(Route, { path: "/response-desk", element: _jsx(ResponseDeskPage, {}) })] }) }), _jsx(Footer, {})] }), _jsx(ToastBanner, {}), _jsx(ReLifeChatbot, {})] }));
}
export default function App() {
    return (_jsxs(BrowserRouter, { children: [_jsx(ScrollToTop, {}), _jsx(Shell, {})] }));
}
