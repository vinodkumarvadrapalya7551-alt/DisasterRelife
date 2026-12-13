import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Building2, CloudOff, Database, Map as MapIcon, Radar, RefreshCw, RotateCcw, UploadCloud, Wifi, } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
function formatRelativeTime(iso) {
    if (!iso)
        return 'never';
    try {
        return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
    catch {
        return iso;
    }
}
function formatSnapshotTime(iso) {
    if (!iso)
        return 'not saved';
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
        ? iso
        : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}
export function OfflineBanner() {
    const isOnline = useAppStore((s) => s.isOnline);
    const lastSyncedAt = useAppStore((s) => s.lastSyncedAt);
    const cwcFetchedAt = useAppStore((s) => s.cwcFetchedAt);
    const outbox = useAppStore((s) => s.outbox);
    const backendMode = useAppStore((s) => s.backendMode);
    const syncNow = useAppStore((s) => s.syncNow);
    const resetDemoData = useAppStore((s) => s.resetDemoData);
    return (_jsx("div", { role: "status", className: `border-b text-xs transition-colors duration-300 ${isOnline
            ? 'border-white/6 bg-white/[0.015] text-slate-400'
            : 'border-amber-400/25 bg-gradient-to-r from-amber-500/12 via-amber-500/8 to-transparent text-amber-100'}`, children: _jsxs("div", { className: "mx-auto flex min-h-9 max-w-[1440px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1 sm:px-5", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-x-2.5 gap-y-1", children: [isOnline ? (_jsxs("span", { className: "inline-flex items-center gap-1.5 font-semibold text-emerald-300", children: [_jsx("span", { className: "live-dot", "aria-hidden": "true" }), _jsx(Wifi, { className: "h-3.5 w-3.5", "aria-hidden": "true" }), "Live"] })) : (_jsxs("span", { className: "inline-flex items-center gap-1.5 font-semibold text-amber-300", children: [_jsx(CloudOff, { className: "h-3.5 w-3.5", "aria-hidden": "true" }), "Offline \u2014 cached data only"] })), _jsx("span", { className: "hidden text-slate-600 sm:inline", "aria-hidden": "true", children: "\u00B7" }), _jsxs("span", { className: "text-slate-400", children: ["Updated", ' ', _jsx("span", { className: "font-mono font-medium text-slate-200", children: formatRelativeTime(lastSyncedAt) })] }), outbox.length > 0 && (_jsxs("span", { className: "inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 font-medium text-sky-200 ring-1 ring-sky-400/30", children: [_jsx(UploadCloud, { className: "h-3 w-3", "aria-hidden": "true" }), outbox.length, " queued report", outbox.length > 1 ? 's' : ''] })), !isOnline && (_jsxs("nav", { className: "flex w-full flex-wrap items-center gap-1.5 pt-1 sm:w-auto sm:pt-0", "aria-label": "Offline data navigation", children: [_jsx("span", { className: "mr-1 font-semibold text-amber-200", children: "Offline access:" }), _jsxs(Link, { to: "/", className: "inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300/20 bg-black/10 px-2.5 font-semibold text-amber-50 transition hover:bg-amber-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300", children: [_jsx(MapIcon, { className: "h-3.5 w-3.5", "aria-hidden": "true" }), "Map"] }), _jsxs(Link, { to: "/shelters", className: "inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300/20 bg-black/10 px-2.5 font-semibold text-amber-50 transition hover:bg-amber-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300", children: [_jsx(Building2, { className: "h-3.5 w-3.5", "aria-hidden": "true" }), "Shelters"] }), _jsxs(Link, { to: "/cwc", className: "inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300/20 bg-black/10 px-2.5 font-semibold text-amber-50 transition hover:bg-amber-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300", title: cwcFetchedAt
                                        ? `Official CWC snapshot saved ${formatSnapshotTime(cwcFetchedAt)}`
                                        : 'No official CWC snapshot saved on this device yet', children: [_jsx(Radar, { className: "h-3.5 w-3.5", "aria-hidden": "true" }), "CWC snapshot \u00B7 ", formatSnapshotTime(cwcFetchedAt)] })] }))] }), _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsxs("span", { className: `hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 sm:inline-flex ${backendMode === 'python'
                                ? 'bg-emerald-500/12 text-emerald-300 ring-emerald-400/25'
                                : 'bg-indigo-500/12 text-indigo-300 ring-indigo-400/25'}`, title: backendMode === 'python'
                                ? 'Connected to the Python API & PostgreSQL'
                                : 'Using local IndexedDB + multi-tab BroadcastChannel demo backend (configure VITE_API_URL for Python)', children: [_jsx(Database, { className: "h-3 w-3", "aria-hidden": "true" }), backendMode === 'python' ? 'Python API Live' : 'Local Demo Backend'] }), isOnline && (_jsxs("button", { type: "button", onClick: () => void syncNow(), className: "inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-300 transition hover:bg-white/8 hover:text-white", children: [_jsx(RefreshCw, { className: "h-3 w-3", "aria-hidden": "true" }), "Sync"] })), backendMode === 'local-demo' && (_jsxs("button", { type: "button", onClick: () => void resetDemoData(), className: "inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-300 transition hover:bg-white/8 hover:text-white", title: "Restore initial seeded Hubballi shelters and hazards", children: [_jsx(RotateCcw, { className: "h-3 w-3", "aria-hidden": "true" }), "Reset Demo"] }))] })] }) }));
}
