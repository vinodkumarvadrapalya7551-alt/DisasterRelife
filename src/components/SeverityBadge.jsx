import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';
export function SeverityBadge({ severity }) {
    const styles = {
        high: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        medium: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
        low: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
    };
    const labels = {
        high: 'HIGH · BLOCKED',
        medium: 'MEDIUM · 3× COST',
        low: 'LOW · 1.3× COST',
    };
    return (_jsxs("span", { className: `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${styles[severity]}`, children: [_jsx("span", { className: `h-1.5 w-1.5 rounded-full ${severity === 'high'
                    ? 'animate-pulse bg-rose-300'
                    : severity === 'medium'
                        ? 'bg-orange-400'
                        : 'bg-amber-300'}` }), labels[severity]] }));
}
export function StatusBadge({ status }) {
    const config = {
        confirmed: {
            style: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
            label: 'Confirmed',
            icon: ShieldAlert,
        },
        pending: {
            style: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
            label: 'Pending Review',
            icon: Clock,
        },
        rejected: {
            style: 'bg-slate-500/20 text-slate-400 border-slate-500/35',
            label: 'Rejected',
            icon: XCircle,
        },
        cleared: {
            style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
            label: 'Cleared',
            icon: CheckCircle2,
        },
    };
    const { style, label, icon: Icon } = config[status];
    return (_jsxs("span", { className: `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`, children: [_jsx(Icon, { className: "h-3.5 w-3.5" }), label] }));
}
export function formatCategoryLabel(category) {
    switch (category) {
        case 'waterlogging':
            return 'Waterlogging';
        case 'blocked_bridge':
            return 'Blocked Bridge';
        case 'power_line':
            return 'Downed Power Line';
        case 'other':
            return 'Other Blockage';
    }
}
export function CategoryChip({ category }) {
    return (_jsxs("span", { className: "inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-2 py-0.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700/80", children: [_jsx(AlertTriangle, { className: "h-3 w-3 text-amber-400" }), formatCategoryLabel(category)] }));
}
