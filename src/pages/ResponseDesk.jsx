import { Bot, Check, CircleAlert, LoaderCircle, Lock, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../data/api';
import { useAppStore } from '../store/useAppStore';

function formatTime(value) {
    if (!value)
        return 'Not available';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString();
}

function EvidenceSummary({ evidence }) {
    const hazards = evidence.sources.verifiedHazards;
    const shelters = evidence.sources.shelters;
    const cwc = evidence.sources.cwc;
    const openShelters = shelters.filter((shelter) => shelter.isOpen).length;
    const availableBeds = shelters
        .filter((shelter) => shelter.isOpen)
        .reduce((total, shelter) => total + shelter.bedsAvailable, 0);

    return (
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Evidence snapshot">
            <div className="glass-flat rounded-2xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified hazards</h3>
                <p className="mt-2 text-2xl font-extrabold text-white">{hazards.confirmedCount}</p>
                <p className="mt-1 text-xs text-slate-400">
                    High {hazards.bySeverity.high} / Medium {hazards.bySeverity.medium} / Low {hazards.bySeverity.low}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Latest report: {formatTime(hazards.latestReportAt)}</p>
            </div>
            <div className="glass-flat rounded-2xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Shelter snapshot</h3>
                <p className="mt-2 text-2xl font-extrabold text-white">{openShelters} open</p>
                <p className="mt-1 text-xs text-slate-400">{availableBeds} reported beds available</p>
                <p className="mt-1 text-[11px] text-slate-500">Confirm directly with shelter operators.</p>
                <ul className="mt-3 space-y-1.5 border-t border-white/8 pt-2">
                    {shelters.map((shelter) => (
                        <li key={shelter.id} className="text-[11px] leading-relaxed text-slate-400">
                            <span className="font-semibold text-slate-200">{shelter.name}</span>
                            {' · '}
                            {shelter.isOpen ? `${shelter.bedsAvailable} / ${shelter.bedsTotal} beds` : 'reported closed'}
                            <span className="block text-[10px] text-slate-500">Updated {formatTime(shelter.updatedAt)}</span>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="glass-flat rounded-2xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Official CWC feed</h3>
                <p className={`mt-2 text-lg font-extrabold ${cwc.status === 'available' ? 'text-white' : 'text-amber-200'}`}>
                    {cwc.status === 'available' ? `${cwc.stationCount} stations` : 'Unavailable'}
                </p>
                {cwc.status === 'available' ? (
                    <p className="mt-1 text-xs text-slate-400">
                        Karnataka: {cwc.karnatakaStationCount}, {cwc.karnatakaWarningStationCount} warning / {cwc.karnatakaDangerStationCount} danger; overall: {cwc.nationalWarningStationCount} warning / {cwc.nationalDangerStationCount} danger
                    </p>
                ) : (
                    <p className="mt-1 text-xs text-slate-400">{cwc.message}</p>
                )}
                <p className="mt-1 text-[11px] text-slate-500">Fetched: {formatTime(cwc.fetchedAt)}</p>
                <a className="mt-1 inline-block text-[11px] font-semibold text-cyan-300 hover:underline" href="https://inf.cwc.gov.in/" target="_blank" rel="noreferrer">
                    Verify at the official CWC portal
                </a>
            </div>
        </section>
    );
}

function BriefCard({ brief, onReview, busyId }) {
    const busy = busyId === brief.id;
    return (
        <article className="glass space-y-5 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-extrabold text-white">Response brief</h2>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${brief.status === 'pending_review' ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/25' : brief.status === 'reviewed' ? 'bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/25' : 'bg-slate-400/15 text-slate-300 ring-1 ring-slate-300/20'}`}>
                            {brief.status.replaceAll('_', ' ')}
                        </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                        Generated {formatTime(brief.createdAt)} · {brief.provider} / {brief.model}
                    </p>
                </div>
                {brief.status === 'pending_review' && (
                    <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void onReview(brief.id, 'reviewed')} className="btn btn-primary btn-sm">
                            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                            Mark reviewed
                        </button>
                        <button type="button" disabled={busy} onClick={() => void onReview(brief.id, 'dismissed')} className="btn btn-ghost btn-sm">
                            <X className="h-4 w-4" aria-hidden="true" />
                            Dismiss
                        </button>
                    </div>
                )}
            </div>

            <EvidenceSummary evidence={brief.evidence} />

            <section className="space-y-3">
                <h3 className="font-display text-sm font-bold text-cyan-100">AI situation summary</h3>
                <p className="rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.04] p-4 text-sm leading-relaxed text-slate-200">
                    {brief.aiBrief.summary}
                </p>
                <p className="font-mono text-[10px] text-slate-500">
                    Summary evidence: {brief.aiBrief.summaryEvidenceRefs.join(', ')}
                </p>
                {brief.aiBrief.observations.length > 0 && (
                    <ul className="space-y-2">
                        {brief.aiBrief.observations.map((observation, index) => (
                            <li key={`${brief.id}-observation-${index}`} className="glass-flat rounded-xl p-3 text-xs leading-relaxed text-slate-300">
                                {observation.text}
                                <span className="mt-1 block font-mono text-[10px] text-slate-500">
                                    Evidence: {observation.evidenceRefs.join(', ')}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="space-y-3">
                <h3 className="font-display text-sm font-bold text-white">Deterministic review signals</h3>
                {brief.decision.signals.length === 0 ? (
                    <p className="text-xs text-slate-400">No specific review signals were derived from this snapshot. This does not indicate that conditions are safe.</p>
                ) : (
                    <ul className="space-y-2">
                        {brief.decision.signals.map((signal, index) => (
                            <li key={`${brief.id}-signal-${index}`} className="flex gap-2 rounded-xl bg-white/[0.03] p-3 text-xs leading-relaxed text-slate-300">
                                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                                <span><strong className="text-white">{signal.title}.</strong> {signal.detail}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="grid gap-4 md:grid-cols-2">
                <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Operator checks</h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-400">
                        {brief.decision.operatorChecks.map((check, index) => <li key={`${brief.id}-check-${index}`}>{check}</li>)}
                    </ul>
                </div>
                <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Limitations</h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-400">
                        {brief.decision.limitations.map((limitation, index) => <li key={`${brief.id}-limit-${index}`}>{limitation}</li>)}
                    </ul>
                </div>
            </section>
        </article>
    );
}

export function ResponseDeskPage() {
    const staffProfile = useAppStore((state) => state.staffProfile);
    const [briefs, setBriefs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [error, setError] = useState(null);

    const loadBriefs = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await apiRequest('/response/briefs?limit=10');
            setBriefs(result.briefs);
        }
        catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Could not load response briefs.');
        }
        finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (staffProfile?.role === 'verifier')
            void loadBriefs();
    }, [staffProfile?.role, loadBriefs]);

    const generateBrief = async () => {
        setGenerating(true);
        setError(null);
        try {
            const brief = await apiRequest('/response/briefs', { method: 'POST' });
            setBriefs((current) => [brief, ...current].slice(0, 10));
        }
        catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Could not generate a response brief.');
        }
        finally {
            setGenerating(false);
        }
    };

    const reviewBrief = async (id, decision) => {
        setBusyId(id);
        setError(null);
        try {
            const updated = await apiRequest(`/response/briefs/${id}/review`, {
                method: 'PATCH',
                body: JSON.stringify({ decision }),
            });
            setBriefs((current) => current.map((brief) => brief.id === id ? updated : brief));
        }
        catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Could not update the review status.');
        }
        finally {
            setBusyId(null);
        }
    };

    if (staffProfile?.role !== 'verifier') {
        return (
            <div className="animate-fade-up mx-auto max-w-lg p-4 py-12 sm:p-6">
                <div className="glass p-8 text-center sm:p-10">
                    <Lock className="mx-auto h-12 w-12 text-amber-300" aria-hidden="true" />
                    <h1 className="mt-5 font-display text-xl font-extrabold text-white">Verifier Role Required</h1>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">The Response Desk uses verified hazard and shelter data and is available to authorized verifiers.</p>
                    <Link to="/login" className="btn btn-primary mt-6">Go to Staff Sign-In</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-up mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 md:pb-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="eyebrow text-cyan-300">Human-supervised agent workflow</p>
                    <h1 className="page-title mt-1.5 flex items-center gap-2.5">
                        <Bot className="h-7 w-7 text-cyan-300" aria-hidden="true" />
                        Response Desk
                    </h1>
                    <p className="page-subtitle">Research verified reports, shelter snapshots, and the official CWC feed; create an auditable draft for human review.</p>
                </div>
                <button type="button" disabled={generating || loading} onClick={() => void generateBrief()} className="btn btn-primary">
                    {generating ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                    {generating ? 'Researching and drafting…' : 'Generate response brief'}
                </button>
            </header>

            <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-4 text-xs leading-relaxed text-amber-100/90">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-200" aria-hidden="true" />
                <p><strong>Human decision required.</strong> Each run makes one on-demand Gemini API request and saves a draft for review. Agents do not dispatch responders, send alerts, change hazard or shelter records, or declare an area safe. Verify every source and confirm conditions with local incident command.</p>
            </div>

            {error && <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-200">{error}</div>}

            <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-sm font-extrabold text-white">Recent briefs</h2>
                <button type="button" disabled={loading} onClick={() => void loadBriefs()} className="btn btn-ghost btn-sm">
                    {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                    Refresh
                </button>
            </div>

            {loading && briefs.length === 0 ? (
                <div className="glass flex items-center justify-center gap-2 p-10 text-sm text-slate-400">
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Loading recent briefs…
                </div>
            ) : briefs.length === 0 ? (
                <div className="glass p-8 text-center">
                    <p className="font-semibold text-white">No response briefs yet</p>
                    <p className="mt-1 text-sm text-slate-400">Generate a brief to collect current evidence and create a draft for human review.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {briefs.map((brief) => <BriefCard key={brief.id} brief={brief} onReview={reviewBrief} busyId={busyId} />)}
                </div>
            )}
        </div>
    );
}
