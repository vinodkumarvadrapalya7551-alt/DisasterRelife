import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import L from 'leaflet';
import { CheckCircle2, ClipboardCheck, History, Loader2, Lock, RotateCcw, XCircle, } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapView } from '../components/MapView';
import { CategoryChip, SeverityBadge, StatusBadge } from '../components/SeverityBadge';
import { HUBBALLI_GRAPH } from '../routing/graph';
import { useAppStore } from '../store/useAppStore';
const SEVERITY_ACCENT = {
    high: '#fb7185',
    medium: '#fb923c',
    low: '#fbbf24',
};
function HazardReviewCard({ hazard, onReview, }) {
    const [severity, setSeverity] = useState(hazard.severity);
    const [edgeId, setEdgeId] = useState(hazard.edge_id ?? HUBBALLI_GRAPH.edges[0].id);
    const [busy, setBusy] = useState(false);
    const previewMapRef = useRef(null);
    const previewLayerRef = useRef(null);
    const renderPreviewOverlay = (map) => {
        if (!previewLayerRef.current) {
            previewLayerRef.current = L.layerGroup().addTo(map);
        }
        const group = previewLayerRef.current;
        group.clearLayers();
        const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]));
        const edge = HUBBALLI_GRAPH.edges.find((e) => e.id === edgeId);
        if (edge) {
            const a = nodeMap.get(edge.from);
            const b = nodeMap.get(edge.to);
            if (a && b) {
                L.polyline([
                    [a.lat, a.lng],
                    [b.lat, b.lng],
                ], { color: '#f43f5e', weight: 6, opacity: 0.9 }).addTo(group);
            }
        }
        L.circleMarker([hazard.lat, hazard.lng], {
            radius: 8,
            color: '#ffffff',
            fillColor: '#f43f5e',
            fillOpacity: 1,
            weight: 2,
        }).addTo(group);
    };
    useEffect(() => {
        if (previewMapRef.current) {
            renderPreviewOverlay(previewMapRef.current);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [edgeId, hazard.lat, hazard.lng]);
    const handleAction = async (status) => {
        setBusy(true);
        try {
            await onReview(hazard.id, status, severity, edgeId || null);
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("article", { className: "glass animate-fade-up relative grid grid-cols-1 gap-4 overflow-hidden p-4 sm:p-5 lg:grid-cols-[1.25fr_280px]", style: { borderLeft: `3px solid ${SEVERITY_ACCENT[hazard.severity]}` }, children: [_jsxs("div", { className: "space-y-3.5", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(CategoryChip, { category: hazard.category }), _jsx(SeverityBadge, { severity: hazard.severity }), _jsx(StatusBadge, { status: hazard.status }), _jsx("span", { className: "ml-auto font-mono text-[11px] text-slate-500", children: new Date(hazard.created_at).toLocaleTimeString() })] }), _jsx("p", { className: "glass-flat rounded-2xl border-l-2 px-4 py-3 text-sm leading-relaxed text-slate-200", style: { borderLeftColor: SEVERITY_ACCENT[hazard.severity] }, children: hazard.note || 'No citizen note attached.' }), _jsxs("div", { className: "grid grid-cols-1 gap-3 sm:grid-cols-2", children: [_jsxs("div", { children: [_jsx("label", { htmlFor: `sev-${hazard.id}`, className: "field-label", children: "Verified Severity" }), _jsxs("select", { id: `sev-${hazard.id}`, value: severity, onChange: (e) => setSeverity(e.target.value), className: "select text-xs", children: [_jsx("option", { value: "low", children: "Low \u00B7 1.3\u00D7 travel cost" }), _jsx("option", { value: "medium", children: "Medium \u00B7 3\u00D7 travel cost" }), _jsx("option", { value: "high", children: "High \u00B7 Edge removed" })] })] }), _jsxs("div", { children: [_jsx("label", { htmlFor: `edge-${hazard.id}`, className: "field-label", children: "Affected Road Segment" }), _jsx("select", { id: `edge-${hazard.id}`, value: edgeId, onChange: (e) => setEdgeId(e.target.value), className: "select text-xs", children: HUBBALLI_GRAPH.edges.map((edge) => (_jsxs("option", { value: edge.id, children: [edge.name ?? edge.id, edge.isBridge ? ' (Bridge)' : ''] }, edge.id))) })] })] }), _jsxs("div", { className: "flex flex-wrap gap-2 pt-1", children: [hazard.status !== 'confirmed' && (_jsxs("button", { type: "button", disabled: busy, onClick: () => void handleAction('confirmed'), className: "btn bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-[0_8px_28px_-8px_rgba(244,63,94,0.55)] hover:brightness-110", children: [busy ? (_jsx(Loader2, { className: "h-4 w-4 animate-spin", "aria-hidden": "true" })) : (_jsx(CheckCircle2, { className: "h-4 w-4", "aria-hidden": "true" })), "Confirm Hazard"] })), hazard.status === 'pending' && (_jsxs("button", { type: "button", disabled: busy, onClick: () => void handleAction('rejected'), className: "btn btn-ghost", children: [_jsx(XCircle, { className: "h-4 w-4", "aria-hidden": "true" }), "Reject"] })), hazard.status === 'confirmed' && (_jsxs("button", { type: "button", disabled: busy, onClick: () => void handleAction('cleared'), className: "btn btn-primary", children: [busy ? (_jsx(Loader2, { className: "h-4 w-4 animate-spin", "aria-hidden": "true" })) : (_jsx(RotateCcw, { className: "h-4 w-4", "aria-hidden": "true" })), "Clear Resolved Hazard"] }))] }), _jsx("p", { className: "text-[11px] text-slate-500", children: "Confirming instantly re-routes every open app via Realtime. Pending reports have no routing effect." })] }), _jsx("div", { className: "h-48 overflow-hidden rounded-2xl border border-white/10 lg:h-full lg:min-h-[220px]", children: _jsx(MapView, { center: [hazard.lat, hazard.lng], zoom: 15, showGraphLines: true, onMapReady: (map) => {
                        previewMapRef.current = map;
                        renderPreviewOverlay(map);
                    } }) })] }));
}
export function VerifyPage() {
    const hazards = useAppStore((s) => s.hazards);
    const auditLog = useAppStore((s) => s.auditLog);
    const staffProfile = useAppStore((s) => s.staffProfile);
    const reviewHazard = useAppStore((s) => s.reviewHazard);
    const [tab, setTab] = useState('pending');
    const [error, setError] = useState(null);
    if (staffProfile?.role !== 'verifier') {
        return (_jsx("div", { className: "animate-fade-up mx-auto max-w-lg p-4 py-12 sm:p-6", children: _jsxs("div", { className: "glass p-8 text-center sm:p-10", children: [_jsx("span", { className: "mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-500/25 to-rose-500/20 ring-1 ring-amber-400/40", children: _jsx(Lock, { className: "h-8 w-8 text-amber-300", "aria-hidden": "true" }) }), _jsx("h1", { className: "mt-5 font-display text-xl font-extrabold text-white", children: "Verifier Role Required" }), _jsx("p", { className: "mt-2 text-sm leading-relaxed text-slate-400", children: "Row Level Security ensures only authenticated verifiers can confirm, reject, or clear hazards \u2014 hiding a button is never the security model." }), _jsx(Link, { to: "/login", className: "btn btn-primary mt-6", children: "Go to Staff Sign-In \u2192" })] }) }));
    }
    const pendingList = hazards.filter((h) => h.status === 'pending');
    const confirmedList = hazards.filter((h) => h.status === 'confirmed');
    const historyList = hazards.filter((h) => h.status === 'rejected' || h.status === 'cleared');
    const displayed = tab === 'pending' ? pendingList : tab === 'confirmed' ? confirmedList : historyList;
    const tabs = [
        { key: 'pending', label: 'Pending', count: pendingList.length },
        { key: 'confirmed', label: 'Confirmed', count: confirmedList.length },
        { key: 'history', label: 'Cleared / Rejected', count: historyList.length },
    ];
    return (_jsxs("div", { className: "animate-fade-up mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 md:pb-6", children: [_jsxs("div", { className: "flex flex-wrap items-end justify-between gap-4", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow text-cyan-300", children: "Official Verification Queue" }), _jsxs("h1", { className: "page-title mt-1.5 flex items-center gap-2.5", children: [_jsx(ClipboardCheck, { className: "h-7 w-7 shrink-0 text-cyan-300", "aria-hidden": "true" }), "Hazard Moderation"] }), _jsx("p", { className: "page-subtitle", children: "Confirm a hazard and every citizen's route recalculates in real time. Clear it and the shorter path returns instantly." })] }), _jsx("div", { className: "segmented overflow-x-auto", role: "tablist", "aria-label": "Hazard queue", children: tabs.map((t) => (_jsxs("button", { type: "button", role: "tab", "aria-selected": tab === t.key, onClick: () => setTab(t.key), className: "segmented-btn shrink-0", "data-active": tab === t.key, children: [t.label, _jsx("span", { className: `inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold ${tab === t.key ? 'bg-black/25 text-slate-950' : 'bg-white/10 text-slate-300'}`, children: t.count })] }, t.key))) })] }), error && (_jsx("div", { role: "alert", className: "rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200", children: error })), displayed.length === 0 ? (_jsxs("div", { className: "glass animate-scale-in p-10 text-center", children: [_jsx("span", { className: "mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/12 ring-1 ring-emerald-400/30", children: _jsx(ClipboardCheck, { className: "h-6 w-6 text-emerald-300", "aria-hidden": "true" }) }), _jsx("h2", { className: "mt-4 font-display text-base font-bold text-white", children: "Queue clear" }), _jsx("p", { className: "mx-auto mt-1 max-w-sm text-sm text-slate-400", children: "No hazards here right now. New citizen reports will appear in Pending the moment they arrive." })] })) : (_jsx("div", { className: "space-y-4", children: displayed.map((h) => (_jsx(HazardReviewCard, { hazard: h, onReview: async (id, status, sev, edge) => {
                        setError(null);
                        try {
                            await reviewHazard(id, status, sev, edge);
                        }
                        catch (err) {
                            setError(err instanceof Error ? err.message : 'Review failed');
                        }
                    } }, h.id))) }, tab)), _jsxs("section", { className: "glass p-5", "aria-label": "Audit log", children: [_jsxs("h2", { className: "flex items-center gap-2.5 font-display text-sm font-extrabold text-white", children: [_jsx("span", { className: "flex h-8 w-8 items-center justify-center rounded-lg bg-white/6 ring-1 ring-white/10", children: _jsx(History, { className: "h-4 w-4 text-slate-300", "aria-hidden": "true" }) }), "Verification & Stock Audit Log"] }), auditLog.length === 0 ? (_jsx("p", { className: "mt-3 text-xs text-slate-500", children: "No audit events recorded in this session yet \u2014 every review and stock change is logged here." })) : (_jsx("ol", { className: "mt-4 max-h-52 space-y-1 overflow-y-auto pr-1", children: auditLog.map((entry) => (_jsxs("li", { className: "glass-flat flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs", children: [_jsx("span", { className: "truncate font-mono text-slate-200", children: entry.action }), _jsx("span", { className: "shrink-0 font-mono text-slate-500", children: new Date(entry.at).toLocaleTimeString() })] }, entry.id))) }))] })] }));
}
