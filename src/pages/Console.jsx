import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { BedDouble, CheckCircle2, HeartPulse, Loader2, Lock, Minus, Package, Plus, Power, Save, } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
function StepperField({ id, label, icon, value, onChange, }) {
    return (_jsxs("div", { children: [_jsxs("label", { htmlFor: id, className: "field-label flex items-center gap-1.5", children: [icon, label] }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx("button", { type: "button", onClick: () => onChange(Math.max(0, value - 1)), disabled: value <= 0, className: "icon-btn disabled:opacity-35", "aria-label": `Decrease ${label}`, children: _jsx(Minus, { className: "h-4 w-4", "aria-hidden": "true" }) }), _jsx("input", { id: id, type: "number", min: 0, inputMode: "numeric", value: value, onChange: (e) => onChange(Math.max(0, Number(e.target.value) || 0)), className: "input flex-1 text-center font-mono text-base font-bold" }), _jsx("button", { type: "button", onClick: () => onChange(value + 1), className: "icon-btn", "aria-label": `Increase ${label}`, children: _jsx(Plus, { className: "h-4 w-4", "aria-hidden": "true" }) })] })] }));
}
export function ConsolePage() {
    const shelters = useAppStore((s) => s.shelters);
    const staffProfile = useAppStore((s) => s.staffProfile);
    const changeBeds = useAppStore((s) => s.changeBeds);
    const updateStock = useAppStore((s) => s.updateStock);
    const assignedShelter = shelters.find((s) => s.id === staffProfile?.shelter_id) ?? null;
    const [foodPackets, setFoodPackets] = useState(assignedShelter?.food_packets ?? 0);
    const [medicalKits, setMedicalKits] = useState(assignedShelter?.medical_kits ?? 0);
    const [isOpen, setIsOpen] = useState(assignedShelter?.is_open ?? true);
    const [busy, setBusy] = useState(false);
    const [savedNotice, setSavedNotice] = useState(false);
    const [error, setError] = useState(null);
    useEffect(() => {
        if (assignedShelter) {
            setFoodPackets(assignedShelter.food_packets);
            setMedicalKits(assignedShelter.medical_kits);
            setIsOpen(assignedShelter.is_open);
        }
    }, [assignedShelter]);
    if (staffProfile?.role !== 'shelter_admin' || !assignedShelter) {
        return (_jsx("div", { className: "animate-fade-up mx-auto max-w-lg p-4 py-12 sm:p-6", children: _jsxs("div", { className: "glass p-8 text-center sm:p-10", children: [_jsx("span", { className: "mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 ring-1 ring-emerald-400/40", children: _jsx(Lock, { className: "h-8 w-8 text-emerald-300", "aria-hidden": "true" }) }), _jsx("h1", { className: "mt-5 font-display text-xl font-extrabold text-white", children: "Shelter Admin Access Required" }), _jsx("p", { className: "mt-2 text-sm leading-relaxed text-slate-400", children: "Only a shelter's assigned admin can atomically adjust bed occupancy, stock counts, and open/closed status." }), _jsx(Link, { to: "/login", className: "btn btn-primary mt-6", children: "Go to Staff Sign-In \u2192" })] }) }));
    }
    const freeBeds = assignedShelter.beds_total - assignedShelter.beds_used;
    const pct = assignedShelter.beds_total > 0
        ? Math.round((assignedShelter.beds_used / assignedShelter.beds_total) * 100)
        : 100;
    const handleDelta = async (delta) => {
        setError(null);
        setBusy(true);
        try {
            await changeBeds(assignedShelter.id, delta);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to update occupancy');
        }
        finally {
            setBusy(false);
        }
    };
    const handleSaveStock = async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
            await updateStock(assignedShelter.id, foodPackets, medicalKits, isOpen);
            setSavedNotice(true);
            setTimeout(() => setSavedNotice(false), 3000);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to save stock');
        }
        finally {
            setBusy(false);
        }
    };
    const releaseBtn = 'btn btn-ghost min-h-12 w-full border-white/12 bg-black/25 text-slate-100 hover:bg-white/8';
    const occupyBtn = 'btn min-h-12 w-full text-slate-950 shadow-lg hover:brightness-110';
    return (_jsxs("div", { className: "animate-fade-up mx-auto max-w-3xl space-y-5 p-4 pb-24 sm:p-6 md:pb-6", children: [_jsxs("div", { className: "flex flex-wrap items-end justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow text-emerald-300", children: "Shelter Admin Console" }), _jsx("h1", { className: "page-title mt-1.5", children: assignedShelter.name }), _jsx("p", { className: "page-subtitle", children: "Live occupancy feeds citizen routing the instant you save." })] }), _jsxs("span", { className: `inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold tracking-wide uppercase ring-1 ${assignedShelter.is_open && freeBeds > 0
                            ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/40'
                            : 'bg-rose-500/15 text-rose-300 ring-rose-400/40'}`, children: [_jsx("span", { className: `h-2 w-2 rounded-full ${assignedShelter.is_open && freeBeds > 0 ? 'bg-emerald-400' : 'bg-rose-400'}`, "aria-hidden": "true" }), !assignedShelter.is_open ? 'Closed' : freeBeds === 0 ? 'Full · 0 free' : `${freeBeds} beds open`] })] }), error && (_jsx("div", { role: "alert", className: "rounded-2xl border border-rose-400/40 bg-rose-500/12 p-3.5 text-xs text-rose-200", children: error })), _jsxs("section", { className: "glass relative space-y-5 overflow-hidden p-5 sm:p-6", "aria-label": "Bed occupancy", children: [_jsx("span", { className: "absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 to-emerald-400", "aria-hidden": "true" }), _jsxs("div", { className: "flex flex-wrap items-start justify-between gap-3 pt-1", children: [_jsxs("h2", { className: "flex items-center gap-2.5 font-display text-base font-extrabold text-white", children: [_jsx("span", { className: "flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/30", children: _jsx(BedDouble, { className: "h-5 w-5 text-cyan-300", "aria-hidden": "true" }) }), "Live Bed Occupancy"] }), _jsxs("div", { className: "text-right", children: [_jsxs("span", { className: "font-display text-2xl font-extrabold text-white", children: [assignedShelter.beds_used, _jsxs("span", { className: "text-slate-500", children: ["/", assignedShelter.beds_total] })] }), _jsx("span", { className: "block text-[10px] font-bold tracking-widest text-slate-500 uppercase", children: "beds used" })] })] }), _jsxs("div", { children: [_jsx("div", { className: "capacity-bar h-3", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Occupancy", children: _jsx("div", { className: `capacity-fill ${freeBeds === 0
                                        ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                                        : freeBeds < 10
                                            ? 'bg-gradient-to-r from-amber-400 to-orange-400'
                                            : 'bg-gradient-to-r from-emerald-400 to-cyan-400'}`, style: { width: `${Math.min(100, pct)}%` } }) }), _jsxs("div", { className: "mt-1.5 flex justify-between font-mono text-[11px] text-slate-500", children: [_jsxs("span", { children: [pct, "% full"] }), _jsxs("span", { children: [freeBeds, " free"] })] })] }), _jsxs("div", { className: "grid grid-cols-2 gap-2.5 lg:grid-cols-4", children: [_jsxs("button", { type: "button", disabled: busy || assignedShelter.beds_used < 5, onClick: () => void handleDelta(-5), className: releaseBtn, children: [_jsx(Minus, { className: "h-4 w-4", "aria-hidden": "true" }), " 5 Beds Free"] }), _jsxs("button", { type: "button", disabled: busy || assignedShelter.beds_used < 1, onClick: () => void handleDelta(-1), className: releaseBtn, children: [_jsx(Minus, { className: "h-4 w-4", "aria-hidden": "true" }), " 1 Bed Free"] }), _jsxs("button", { type: "button", disabled: busy || freeBeds < 1, onClick: () => void handleDelta(1), className: `${occupyBtn} bg-gradient-to-r from-amber-400 to-amber-500`, children: [_jsx(Plus, { className: "h-4 w-4", "aria-hidden": "true" }), " 1 Occupied"] }), _jsxs("button", { type: "button", disabled: busy || freeBeds < 5, onClick: () => void handleDelta(5), className: `${occupyBtn} bg-gradient-to-r from-rose-500 to-orange-500 text-white`, children: [_jsx(Plus, { className: "h-4 w-4", "aria-hidden": "true" }), " 5 Occupied"] })] }), _jsxs("div", { className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-400", children: [_jsx("span", { className: "max-w-md leading-relaxed", children: "Atomic delta updates with a strict 0\u2026total check \u2014 over-booking is impossible, even with simultaneous updates." }), freeBeds > 0 && (_jsxs("button", { type: "button", disabled: busy, onClick: () => void handleDelta(freeBeds), className: "inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-rose-300 underline decoration-rose-400/50 underline-offset-4 transition hover:text-rose-200", children: ["Mark shelter full (+", freeBeds, ")"] }))] })] }), _jsxs("form", { onSubmit: handleSaveStock, className: "glass space-y-5 p-5 sm:p-6", children: [_jsx("h2", { className: "font-display text-base font-extrabold text-white", children: "Supplies & Intake Status" }), _jsxs("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2", children: [_jsx(StepperField, { id: "food-packets", label: "Food Packets", icon: _jsx(Package, { className: "h-4 w-4 text-amber-300", "aria-hidden": "true" }), value: foodPackets, onChange: setFoodPackets }), _jsx(StepperField, { id: "medical-kits", label: "Medical Kits", icon: _jsx(HeartPulse, { className: "h-4 w-4 text-rose-300", "aria-hidden": "true" }), value: medicalKits, onChange: setMedicalKits })] }), _jsxs("div", { className: "glass-flat flex items-center justify-between gap-3 p-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("span", { className: `flex h-10 w-10 items-center justify-center rounded-2xl ring-1 ${isOpen ? 'bg-emerald-500/15 ring-emerald-400/30' : 'bg-rose-500/15 ring-rose-400/30'}`, children: _jsx(Power, { className: `h-5 w-5 ${isOpen ? 'text-emerald-300' : 'text-rose-300'}`, "aria-hidden": "true" }) }), _jsxs("div", { children: [_jsx("div", { className: "text-sm font-bold text-white", children: "Accepting Evacuees" }), _jsx("div", { className: "text-xs text-slate-400", children: "Closed shelters are skipped by the routing engine immediately." })] })] }), _jsxs("div", { className: "flex shrink-0 items-center gap-2.5", children: [_jsx("span", { className: `font-display text-xs font-extrabold tracking-wider ${isOpen ? 'text-emerald-300' : 'text-rose-300'}`, "aria-live": "polite", children: isOpen ? 'OPEN' : 'CLOSED' }), _jsx("button", { type: "button", role: "switch", "aria-checked": isOpen, "aria-label": "Accepting evacuees", onClick: () => setIsOpen((v) => !v), className: `relative h-9 w-16 shrink-0 rounded-full transition-colors duration-300 ${isOpen ? 'bg-gradient-to-r from-emerald-500 to-cyan-500' : 'bg-rose-500/80'}`, children: _jsx("span", { className: `absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-all duration-300 ${isOpen ? 'left-8' : 'left-1'}`, "aria-hidden": "true" }) })] })] }), _jsxs("div", { className: "flex flex-wrap items-center justify-between gap-3", children: [_jsxs("button", { type: "submit", disabled: busy, className: "btn btn-primary", children: [busy ? (_jsx(Loader2, { className: "h-4 w-4 animate-spin", "aria-hidden": "true" })) : (_jsx(Save, { className: "h-4 w-4", "aria-hidden": "true" })), "Save Stock & Status"] }), savedNotice && (_jsxs("span", { role: "status", className: "animate-scale-in inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300", children: [_jsx(CheckCircle2, { className: "h-4 w-4", "aria-hidden": "true" }), "Saved & pushed to live routing"] }))] })] })] }));
}
