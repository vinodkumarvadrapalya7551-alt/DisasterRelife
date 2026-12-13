import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import L from 'leaflet';
import { AlertOctagon, CheckCircle2, Construction, Info, Loader2, MapPin, Send, TriangleAlert, UploadCloud, Waves, Zap, } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapView } from '../components/MapView';
import { findNearestEdge, HUBBALLI_GRAPH } from '../routing/graph';
import { useAppStore } from '../store/useAppStore';
const CATEGORIES = [
    {
        value: 'waterlogging',
        label: 'Waterlogging',
        hint: 'Flooded road surface',
        icon: Waves,
        tileClass: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
    },
    {
        value: 'blocked_bridge',
        label: 'Blocked Bridge',
        hint: 'Bridge submerged / closed',
        icon: Construction,
        tileClass: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
    },
    {
        value: 'power_line',
        label: 'Power Line',
        hint: 'Downed live wire hazard',
        icon: Zap,
        tileClass: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
    },
    {
        value: 'other',
        label: 'Other Blockage',
        hint: 'Debris, fallen tree, landslide',
        icon: TriangleAlert,
        tileClass: 'bg-slate-500/15 text-slate-300 ring-slate-400/30',
    },
];
const SEVERITIES = [
    {
        value: 'low',
        label: 'Low',
        desc: 'Passable with caution · 1.3× cost',
        icon: Info,
        activeClass: 'border-amber-400/70 bg-amber-400/12 text-amber-100',
        iconClass: 'text-amber-300',
    },
    {
        value: 'medium',
        label: 'Medium',
        desc: 'Slow / deep water · 3× cost',
        icon: TriangleAlert,
        activeClass: 'border-orange-400/70 bg-orange-500/15 text-orange-100',
        iconClass: 'text-orange-300',
    },
    {
        value: 'high',
        label: 'High',
        desc: 'Impassable · road closed',
        icon: AlertOctagon,
        activeClass: 'border-rose-400/70 bg-rose-500/18 text-rose-100',
        iconClass: 'text-rose-300',
    },
];
function StepLabel({ n, title }) {
    return (_jsxs("span", { className: "mb-3 flex items-center gap-2.5", children: [_jsx("span", { className: "flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-emerald-400 font-mono text-[11px] font-bold text-slate-950", children: n }), _jsx("span", { className: "text-xs font-bold tracking-wider text-slate-200 uppercase", children: title })] }));
}
export function ReportPage() {
    const userLocation = useAppStore((s) => s.userLocation);
    const outbox = useAppStore((s) => s.outbox);
    const isOnline = useAppStore((s) => s.isOnline);
    const submitHazardReport = useAppStore((s) => s.submitHazardReport);
    const [category, setCategory] = useState('blocked_bridge');
    const [severity, setSeverity] = useState('high');
    const [pin, setPin] = useState({ lat: 15.3618, lng: 75.1258 });
    const [edgeId, setEdgeId] = useState(() => {
        const match = findNearestEdge(15.3618, 75.1258);
        return match?.edge.id ?? HUBBALLI_GRAPH.edges[0].id;
    });
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [submittedResult, setSubmittedResult] = useState(null);
    const [error, setError] = useState(null);
    const markerLayerRef = useRef(null);
    const handlePinSelect = (lat, lng) => {
        setPin({ lat, lng });
        const nearest = findNearestEdge(lat, lng);
        if (nearest)
            setEdgeId(nearest.edge.id);
    };
    const syncMapMarker = (map) => {
        if (!markerLayerRef.current) {
            markerLayerRef.current = L.layerGroup().addTo(map);
        }
        const group = markerLayerRef.current;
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
                ], { color: '#f43f5e', weight: 6, opacity: 0.85 }).addTo(group);
            }
        }
        const icon = L.divIcon({
            className: 'report-pin-icon',
            html: `<div style="width:24px;height:24px;border-radius:9999px;background:#f43f5e;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.6),0 0 0 5px rgba(244,63,94,0.25);"></div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
        });
        L.marker([pin.lat, pin.lng], { icon }).addTo(group);
    };
    const mapRef = useRef(null);
    useEffect(() => {
        if (mapRef.current)
            syncMapMarker(mapRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pin, edgeId]);
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            const res = await submitHazardReport({
                category,
                severity,
                edge_id: edgeId || null,
                lat: pin.lat,
                lng: pin.lng,
                note: note.trim(),
            });
            setSubmittedResult(res);
            setNote('');
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to submit report');
        }
        finally {
            setSubmitting(false);
        }
    };
    return (_jsxs("div", { className: "animate-fade-up mx-auto max-w-6xl space-y-6 p-4 sm:p-6", children: [_jsxs("div", { className: "flex flex-wrap items-end justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow text-amber-300", children: "Citizen Hazard Reporting" }), _jsx("h1", { className: "page-title mt-1.5", children: "Report a Road Hazard" }), _jsxs("p", { className: "page-subtitle", children: ["Reports start as ", _jsx("strong", { className: "font-semibold text-sky-300", children: "pending" }), " \u2014 false reports can't disrupt anyone's route until a verifier confirms them."] })] }), _jsxs("button", { type: "button", onClick: () => handlePinSelect(userLocation.lat, userLocation.lng), className: "btn btn-ghost", children: [_jsx(MapPin, { className: "h-4 w-4 text-sky-300", "aria-hidden": "true" }), "Use My Start Pin"] })] }), submittedResult && (_jsxs("div", { role: "status", className: `animate-scale-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 backdrop-blur-xl ${submittedResult.queuedOffline
                    ? 'border-amber-400/40 bg-amber-500/12 text-amber-100'
                    : 'border-emerald-400/40 bg-emerald-500/12 text-emerald-100'}`, children: [_jsxs("div", { className: "flex items-start gap-3", children: [submittedResult.queuedOffline ? (_jsx(UploadCloud, { className: "mt-0.5 h-5 w-5 shrink-0 text-amber-300", "aria-hidden": "true" })) : (_jsx(CheckCircle2, { className: "mt-0.5 h-5 w-5 shrink-0 text-emerald-300", "aria-hidden": "true" })), _jsxs("div", { children: [_jsx("div", { className: "font-display text-sm font-bold", children: submittedResult.queuedOffline
                                            ? 'Saved offline in the outbox'
                                            : 'Hazard report submitted as pending' }), _jsxs("div", { className: "mt-0.5 text-xs opacity-85", children: ["ID ", _jsx("code", { className: "font-mono", children: submittedResult.id }), ' ', submittedResult.queuedOffline
                                                ? '— will upload automatically on reconnect, without duplicating.'
                                                : '— next step: verifier review.'] })] })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Link, { to: "/verify", className: "btn btn-ghost btn-sm", children: "Open Verifier Queue \u2192" }), _jsx(Link, { to: "/", className: "btn btn-primary btn-sm", children: "Back to Map" })] })] })), _jsxs("form", { onSubmit: handleSubmit, className: "grid grid-cols-1 gap-5 lg:grid-cols-[1.08fr_1fr]", children: [_jsxs("div", { className: "glass space-y-7 p-5 sm:p-6", children: [_jsxs("div", { children: [_jsx(StepLabel, { n: 1, title: "Hazard Category" }), _jsx("div", { className: "grid grid-cols-2 gap-2.5", role: "group", "aria-label": "Hazard category", children: CATEGORIES.map((c) => {
                                            const Icon = c.icon;
                                            const selected = category === c.value;
                                            return (_jsxs("button", { type: "button", "aria-pressed": selected, onClick: () => setCategory(c.value), className: `relative min-h-[84px] rounded-2xl border p-3.5 text-left transition-all duration-200 active:scale-[0.98] ${selected
                                                    ? 'border-cyan-400/70 bg-cyan-500/12 shadow-[0_0_0_1px_rgba(34,211,238,0.35),0_10px_28px_-12px_rgba(34,211,238,0.45)]'
                                                    : 'border-white/8 bg-black/25 hover:border-white/18 hover:bg-white/[0.04]'}`, children: [selected && (_jsx(CheckCircle2, { className: "absolute top-2.5 right-2.5 h-4.5 w-4.5 text-cyan-300", "aria-hidden": "true" })), _jsx("span", { className: `inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${c.tileClass}`, children: _jsx(Icon, { className: "h-4.5 w-4.5" }) }), _jsx("div", { className: "mt-2.5 text-sm font-bold text-white", children: c.label }), _jsx("div", { className: "mt-0.5 text-[11px] text-slate-400", children: c.hint })] }, c.value));
                                        }) })] }), _jsxs("div", { children: [_jsx(StepLabel, { n: 2, title: "Severity" }), _jsx("div", { className: "grid grid-cols-3 gap-2.5", role: "group", "aria-label": "Severity", children: SEVERITIES.map((s) => {
                                            const Icon = s.icon;
                                            const selected = severity === s.value;
                                            return (_jsxs("button", { type: "button", "aria-pressed": selected, onClick: () => setSeverity(s.value), className: `min-h-[84px] rounded-2xl border p-3 text-left transition-all duration-200 active:scale-[0.98] ${selected
                                                    ? s.activeClass
                                                    : 'border-white/8 bg-black/25 text-slate-300 hover:border-white/18 hover:bg-white/[0.04]'}`, children: [_jsx(Icon, { className: `h-5 w-5 ${selected ? s.iconClass : 'text-slate-500'}`, "aria-hidden": "true" }), _jsx("div", { className: "mt-2 text-sm font-extrabold", children: s.label }), _jsx("div", { className: "mt-0.5 text-[11px] leading-snug opacity-80", children: s.desc })] }, s.value));
                                        }) })] }), _jsxs("div", { children: [_jsxs("label", { htmlFor: "edge-select", className: "field-label", children: ["3 \u00B7 Nearest Road Segment ", _jsx("span", { className: "font-medium text-slate-500 normal-case", children: "(auto-snapped from pin)" })] }), _jsx("select", { id: "edge-select", value: edgeId, onChange: (e) => setEdgeId(e.target.value), className: "select", children: HUBBALLI_GRAPH.edges.map((edge) => (_jsxs("option", { value: edge.id, children: [edge.name ?? edge.id, " (", edge.metres, "m", edge.isBridge ? ' · Bridge' : '', ")"] }, edge.id))) })] }), _jsxs("div", { children: [_jsxs("div", { className: "flex items-baseline justify-between", children: [_jsx("label", { htmlFor: "hazard-note", className: "field-label", children: "4 \u00B7 What Do You See?" }), _jsxs("span", { className: "font-mono text-[10px] text-slate-500", children: [note.length, "/240"] })] }), _jsx("textarea", { id: "hazard-note", rows: 3, maxLength: 240, value: note, onChange: (e) => setNote(e.target.value), placeholder: "e.g., Water above waist height near the Tolankere bridge approach\u2026", className: "input resize-none leading-relaxed" }), _jsx("p", { className: "mt-1.5 text-[11px] text-slate-500", children: "Plain text only. Never walk or drive through floodwater to take this report." })] }), error && (_jsx("div", { role: "alert", className: "rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200", children: error })), _jsxs("button", { type: "submit", disabled: submitting, className: "btn btn-danger-grad btn-lg w-full", children: [submitting ? (_jsx(Loader2, { className: "h-5 w-5 animate-spin", "aria-hidden": "true" })) : (_jsx(Send, { className: "h-5 w-5", "aria-hidden": "true" })), submitting
                                        ? 'Submitting…'
                                        : isOnline
                                            ? 'Submit Hazard Report'
                                            : 'Save to Offline Outbox'] })] }), _jsxs("div", { className: "space-y-5", children: [_jsxs("div", { className: "glass overflow-hidden", children: [_jsxs("div", { className: "flex items-center justify-between gap-2 border-b border-white/8 px-4 py-3", children: [_jsxs("span", { className: "flex items-center gap-2 text-xs font-bold text-slate-100", children: [_jsx("span", { className: "flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/15 ring-1 ring-rose-400/30", children: _jsx(MapPin, { className: "h-4 w-4 text-rose-300", "aria-hidden": "true" }) }), "Tap the map to drop the hazard pin"] }), _jsxs("span", { className: "rounded-full bg-black/35 px-2.5 py-1 font-mono text-[11px] text-cyan-300 ring-1 ring-white/10", children: [pin.lat.toFixed(4), ", ", pin.lng.toFixed(4)] })] }), _jsx("div", { className: "h-[340px]", children: _jsx(MapView, { center: [pin.lat, pin.lng], zoom: 15, showGraphLines: true, onMapClick: handlePinSelect, onMapReady: (m) => {
                                                mapRef.current = m;
                                                syncMapMarker(m);
                                            } }) })] }), _jsxs("div", { className: "glass p-5", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("h2", { className: "flex items-center gap-2.5 font-display text-sm font-bold text-white", children: [_jsx("span", { className: "flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 ring-1 ring-sky-400/30", children: _jsx(UploadCloud, { className: "h-4 w-4 text-sky-300", "aria-hidden": "true" }) }), "Offline Outbox Queue"] }), _jsx("span", { className: "inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-white/8 px-2 font-mono text-xs font-bold text-slate-200 ring-1 ring-white/10", children: outbox.length })] }), outbox.length === 0 ? (_jsx("p", { className: "mt-3 text-xs leading-relaxed text-slate-400", children: "No reports queued offline. If connectivity drops, reports are saved here with a client-generated UUID and sent automatically when you're back online \u2014 never duplicated." })) : (_jsx("ul", { className: "mt-3 space-y-2", children: outbox.map((item) => (_jsxs("li", { className: "glass-flat p-3 text-xs", children: [_jsxs("div", { className: "flex items-center justify-between font-semibold text-amber-200", children: [_jsxs("span", { className: "capitalize", children: [item.category.replace('_', ' '), " (", item.severity, ")"] }), _jsx("span", { className: "font-mono text-[10px] tracking-wider text-sky-300 uppercase", children: item.sync_status })] }), item.note && _jsx("p", { className: "mt-1 text-slate-400", children: item.note })] }, item.id))) }))] })] })] })] }));
}
