import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import L from 'leaflet';
import { BedDouble, Building2, Clock, Globe, Layers, Loader2, LocateFixed, Moon, Radar, Route as RouteIcon, Satellite, Sun, TriangleAlert, Waves, X, } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CwcStationLayer } from '../components/CwcStationLayer';
import { FloodExtentLayer } from '../components/FloodExtentLayer';
import { GlobeView } from '../components/GlobeView';
import { HazardLayer } from '../components/HazardLayer';
import { MapView } from '../components/MapView';
import { RouteLayer } from '../components/RouteLayer';
import { RoutePanel } from '../components/RoutePanel';
import { ShelterLayer } from '../components/ShelterLayer';
import { HUBBALLI_GRAPH } from '../routing/graph';
import { useAppStore } from '../store/useAppStore';
const LEGEND_ITEMS = [
    { swatchClass: 'bg-emerald-400', label: 'Safe Route' },
    { swatchClass: 'border-t-2 border-dashed border-sky-400', label: 'Backup Route' },
    { swatchClass: 'bg-rose-500', label: 'Blocked Road' },
    { swatchClass: 'bg-orange-400', label: '3× / 1.3× Cost' },
    { swatchClass: 'bg-emerald-500', label: 'Shelter Open' },
    { swatchClass: 'bg-slate-500', label: 'Full / Closed' },
    { swatchClass: 'bg-cyan-300 ring-2 ring-cyan-300/40', label: 'CWC Station' },
    { swatchClass: 'bg-red-600/70 border border-red-400', label: 'CWC danger zone' },
    { swatchClass: 'bg-orange-500/60 border border-orange-300', label: 'CWC warning zone' },
    { swatchClass: 'bg-sky-400/40 border border-sky-300', label: 'Other CWC extent' },
];
function LayerToggleRow({ icon: Icon, tileClass, title, desc, checked, onChange, }) {
    return (_jsxs("button", { type: "button", role: "switch", "aria-checked": checked, onClick: onChange, className: "flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/6", children: [_jsx("span", { className: `flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${tileClass}`, children: _jsx(Icon, { className: "h-4.5 w-4.5" }) }), _jsxs("span", { className: "min-w-0 flex-1", children: [_jsx("span", { className: "block truncate text-xs font-bold text-white", children: title }), _jsx("span", { className: "block truncate text-[11px] text-slate-400", children: desc })] }), _jsx("span", { className: `relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-gradient-to-r from-emerald-400 to-cyan-400' : 'bg-white/12'}`, "aria-hidden": "true", children: _jsx("span", { className: `absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${checked ? 'left-[22px]' : 'left-0.5'}` }) })] }));
}
export function MapPage() {
    const shelters = useAppStore((s) => s.shelters);
    const hazards = useAppStore((s) => s.hazards);
    const userLocation = useAppStore((s) => s.userLocation);
    const routeResult = useAppStore((s) => s.routeResult);
    const cwcStations = useAppStore((s) => s.cwcStations);
    const cwcSource = useAppStore((s) => s.cwcSource);
    const cwcFetchedAt = useAppStore((s) => s.cwcFetchedAt);
    const cwcLoading = useAppStore((s) => s.cwcLoading);
    const isOnline = useAppStore((s) => s.isOnline);
    const staffProfile = useAppStore((s) => s.staffProfile);
    const setUserLocation = useAppStore((s) => s.setUserLocation);
    const setCwcFloodRiskEdges = useAppStore((s) => s.setCwcFloodRiskEdges);
    const [layers, setLayers] = useState({
        route: true,
        hazards: true,
        pending: false,
        shelters: true,
        cwcStations: true,
        inundation: false,
        graph: false,
    });
    const [baseStyle, setBaseStyle] = useState('dark');
    const [showLayersPanel, setShowLayersPanel] = useState(false);
    const [inundationStatus, setInundationStatus] = useState({
        loading: false,
        loaded: 0,
        total: 0,
        error: null,
    });
    const [viewMode, setViewMode] = useState('map');
    const mapInstanceRef = useRef(null);
    const globeInstanceRef = useRef(null);
    useEffect(() => {
        if (!isOnline)
            setViewMode('map');
    }, [isOnline]);
    const toggleLayer = useCallback((key) => {
        setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
    }, []);
    const handleMapClick = useCallback((lat, lng) => {
        setUserLocation(lat, lng, 'Pinned on map');
    }, [setUserLocation]);
    const handleCenterOnRoute = useCallback(() => {
        const map = mapInstanceRef.current;
        if (!map)
            return;
        const primary = routeResult?.primary;
        if (primary && primary.nodePath.length >= 2) {
            const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]));
            const pts = [
                [userLocation.lat, userLocation.lng],
                ...primary.nodePath
                    .map((id) => nodeMap.get(id))
                    .filter((n) => Boolean(n))
                    .map((n) => [n.lat, n.lng]),
            ];
            map.flyToBounds(L.latLngBounds(pts), { padding: [56, 56], maxZoom: 16, duration: 0.9 });
        }
        else {
            map.flyTo([userLocation.lat, userLocation.lng], Math.max(map.getZoom(), 14), { duration: 0.7 });
        }
    }, [routeResult, userLocation]);
    const handleGpsLocation = useCallback((lat, lng) => {
        setViewMode('map');
        setLayers((prev) => ({ ...prev, cwcStations: true, inundation: true }));
        const map = mapInstanceRef.current;
        if (map)
            map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.9 });
    }, []);
    const openShelters = shelters.filter((s) => s.is_open).length;
    const bedsFree = shelters.reduce((sum, s) => sum + (s.is_open ? Math.max(0, s.beds_total - s.beds_used) : 0), 0);
    const confirmedHazards = hazards.filter((h) => h.status === 'confirmed').length;
    const pendingHazards = hazards.filter((h) => h.status === 'pending').length;
    const isVerifier = staffProfile?.role === 'verifier';
    const handleLocationSelect = useCallback((lat, lng, name) => {
        setUserLocation(lat, lng, name);
        setViewMode('map');
        setLayers((prev) => ({ ...prev, cwcStations: true, inundation: true }));
        if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([lat, lng], 10, { duration: 1 });
        }
    }, [setUserLocation]);
    const handleFloodRiskEdges = useCallback((edges) => {
        setCwcFloodRiskEdges(edges);
    }, [setCwcFloodRiskEdges]);
    return (_jsxs("div", { className: "relative mx-auto grid max-w-[1440px] grid-cols-1 pb-20 lg:h-[calc(100dvh-101px)] lg:grid-cols-[404px_1fr] lg:gap-4 lg:p-4", children: [_jsx(RoutePanel, { showGraphLines: layers.graph, onToggleGraphLines: () => toggleLayer('graph'), onCenterOnRoute: handleCenterOnRoute, onGpsLocation: handleGpsLocation, onFloodLocationSelect: handleLocationSelect }), _jsxs("div", { className: "relative order-1 h-[60dvh] min-h-[420px] overflow-hidden bg-night-900 shadow-glass lg:order-2 lg:h-full lg:min-h-0 lg:rounded-3xl lg:border lg:border-white/10", children: [_jsxs("div", { className: "absolute top-14 left-3 z-[400] flex items-center gap-1 sm:top-4 sm:left-4", children: [_jsx("button", { type: "button", onClick: () => setViewMode('map'), "aria-pressed": viewMode === 'map', className: `icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md ${viewMode === 'map' ? 'border-cyan-400/60 text-cyan-200' : ''}`, "aria-label": "Switch to 2D map view", title: "2D Map", children: _jsx(Layers, { className: "h-5 w-5", "aria-hidden": "true" }) }), _jsx("button", { type: "button", onClick: () => setViewMode('globe'), disabled: !isOnline, "aria-pressed": viewMode === 'globe', className: `icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md disabled:cursor-not-allowed disabled:opacity-40 ${viewMode === 'globe' ? 'border-cyan-400/60 text-cyan-200' : ''}`, "aria-label": "Switch to 3D globe view", title: isOnline ? '3D Globe' : '3D globe imagery requires an internet connection', children: _jsx(Globe, { className: "h-5 w-5", "aria-hidden": "true" }) })] }), viewMode === 'map' && (_jsx(MapView, { center: [userLocation.lat, userLocation.lng], zoom: 14, showGraphLines: layers.graph, baseStyle: baseStyle, onMapClick: handleMapClick, onMapReady: (m) => {
                            mapInstanceRef.current = m;
                        }, children: (map) => (_jsxs(_Fragment, { children: [layers.inundation && (_jsx(FloodExtentLayer, { map: map, stations: cwcStations, center: [userLocation.lat, userLocation.lng], onStatus: setInundationStatus, onRiskEdges: handleFloodRiskEdges })), (layers.hazards || layers.pending) && (_jsx(HazardLayer, { map: map, hazards: hazards, includeConfirmed: layers.hazards, includePending: layers.pending && isVerifier })), layers.shelters && (_jsx(ShelterLayer, { map: map, shelters: shelters, selectedShelterId: routeResult?.primary?.shelter.id, backupShelterId: routeResult?.backup?.shelter.id })), layers.route && (_jsx(RouteLayer, { map: map, userLocation: userLocation, snappedNodeId: routeResult?.snappedStartNode.id, primary: routeResult?.primary ?? null, backup: routeResult?.backup ?? null })), layers.cwcStations && (_jsx(CwcStationLayer, { map: map, stations: cwcStations, source: cwcSource, fetchedAt: cwcFetchedAt, center: [userLocation.lat, userLocation.lng] }))] })) })), viewMode === 'globe' && (_jsx(GlobeView, { center: [userLocation.lat, userLocation.lng], zoom: 2.5, onGlobeReady: (globe) => {
                            globeInstanceRef.current = globe;
                        } })), _jsxs("div", { className: "pointer-events-none absolute top-3 left-3 z-[400] flex flex-wrap gap-1.5 sm:top-4 sm:left-4", children: [_jsxs("span", { className: "glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200", children: [_jsx(Building2, { className: "h-3.5 w-3.5 text-emerald-300", "aria-hidden": "true" }), openShelters, "/", shelters.length, " open"] }), _jsxs("span", { className: "glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200", children: [_jsx(BedDouble, { className: "h-3.5 w-3.5 text-cyan-300", "aria-hidden": "true" }), _jsx("span", { className: "font-mono", children: bedsFree }), " beds free"] }), _jsxs("span", { className: "glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200", children: [_jsx(TriangleAlert, { className: "h-3.5 w-3.5 text-rose-300", "aria-hidden": "true" }), _jsx("span", { className: "font-mono", children: confirmedHazards }), " hazards live"] })] }), _jsxs("div", { className: "absolute top-14 right-3 z-[400] flex flex-col gap-2 sm:top-4 sm:right-4", children: [_jsx("button", { type: "button", onClick: handleCenterOnRoute, className: "icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md", "aria-label": "Centre map on safe route", title: "Centre on safe route", children: _jsx(LocateFixed, { className: "h-5 w-5 text-cyan-300", "aria-hidden": "true" }) }), _jsx("button", { type: "button", onClick: () => setShowLayersPanel((v) => !v), "aria-pressed": showLayersPanel, "aria-expanded": showLayersPanel, className: `icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md ${showLayersPanel ? 'border-cyan-400/60 text-cyan-200' : ''}`, "aria-label": "Toggle map layers panel", title: "Map layers", children: _jsx(Layers, { className: `h-5 w-5 ${showLayersPanel ? 'text-cyan-300' : ''}`, "aria-hidden": "true" }) })] }), _jsx("div", { className: "pointer-events-none absolute top-4 left-1/2 z-[400] hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/10 bg-[#060a13]/85 px-3 py-1.5 text-[11px] font-medium text-slate-300 shadow-glass backdrop-blur-md lg:flex", children: "Tap anywhere to move your start pin" }), showLayersPanel && (_jsxs("div", { className: "glass animate-scale-in absolute top-[160px] right-3 left-3 z-[410] max-h-[calc(100dvh-240px)] origin-top-right overflow-y-auto p-4 sm:top-[120px] sm:right-4 sm:left-auto sm:w-[322px] sm:max-h-[calc(100dvh-180px)]", role: "region", "aria-label": "Map layers", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsxs("span", { className: "flex items-center gap-2 font-display text-sm font-extrabold text-white", children: [_jsx(Layers, { className: "h-4 w-4 text-cyan-300", "aria-hidden": "true" }), "Map Layers"] }), _jsx("button", { type: "button", onClick: () => setShowLayersPanel(false), className: "flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white", "aria-label": "Close layers panel", children: _jsx(X, { className: "h-4 w-4", "aria-hidden": "true" }) })] }), _jsx("p", { className: "eyebrow mb-2 text-slate-400", children: "Base Map" }), _jsxs("div", { className: "segmented", role: "group", "aria-label": "Base map style", children: [_jsxs("button", { type: "button", "aria-pressed": baseStyle === 'dark', onClick: () => setBaseStyle('dark'), className: "segmented-btn", "data-active": baseStyle === 'dark', children: [_jsx(Moon, { className: "h-4 w-4", "aria-hidden": "true" }), " Dark"] }), _jsxs("button", { type: "button", "aria-pressed": baseStyle === 'light', onClick: () => setBaseStyle('light'), className: "segmented-btn", "data-active": baseStyle === 'light', children: [_jsx(Sun, { className: "h-4 w-4", "aria-hidden": "true" }), " Light"] }), _jsxs("button", { type: "button", "aria-pressed": baseStyle === 'satellite', onClick: () => setBaseStyle('satellite'), className: "segmented-btn", "data-active": baseStyle === 'satellite', children: [_jsx(Satellite, { className: "h-4 w-4", "aria-hidden": "true" }), " Satellite"] })] }), !isOnline && (_jsx("p", { className: "mt-1.5 text-[11px] text-amber-300", children: "Offline \u2014 tiles paused, vector road graph is shown instead." })), _jsx("p", { className: "eyebrow mt-5 mb-1.5 text-slate-400", children: "Visualization Layers" }), _jsxs("div", { className: "space-y-0.5", children: [_jsx(LayerToggleRow, { icon: RouteIcon, tileClass: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30", title: "Safe Route & My Location", desc: "Dijkstra path + backup corridor", checked: layers.route, onChange: () => toggleLayer('route') }), _jsx(LayerToggleRow, { icon: TriangleAlert, tileClass: "bg-rose-500/15 text-rose-300 ring-rose-400/30", title: "Confirmed Flood Hazards", desc: `${confirmedHazards} verified · roads re-routed around them`, checked: layers.hazards, onChange: () => toggleLayer('hazards') }), isVerifier && (_jsx(LayerToggleRow, { icon: Clock, tileClass: "bg-sky-500/15 text-sky-300 ring-sky-400/30", title: "Pending Reports", desc: `${pendingHazards} awaiting verification (no routing effect)`, checked: layers.pending, onChange: () => toggleLayer('pending') })), _jsx(LayerToggleRow, { icon: Building2, tileClass: "bg-cyan-500/15 text-cyan-300 ring-cyan-400/30", title: "Shelters & Capacity", desc: `${openShelters} open · ${bedsFree} beds free`, checked: layers.shelters, onChange: () => toggleLayer('shelters') }), _jsx(LayerToggleRow, { icon: Radar, tileClass: "bg-cyan-500/15 text-cyan-300 ring-cyan-400/30", title: "CWC River Stations", desc: cwcStations.length > 0 ? `${cwcStations.length} live CWC stations` : cwcLoading ? 'Connecting to inf.cwc.gov.in…' : 'Live CWC water levels', checked: layers.cwcStations, onChange: () => toggleLayer('cwcStations') }), _jsx(LayerToggleRow, { icon: Waves, tileClass: "bg-sky-500/15 text-sky-300 ring-sky-400/30", title: "CWC Forecast Flood Risk Zones", desc: "Forecast red/amber zones near your location", checked: layers.inundation, onChange: () => toggleLayer('inundation') }), layers.inundation && (_jsxs("p", { className: "px-2.5 pt-1 text-[11px] leading-relaxed", children: [_jsx("span", { className: "mb-1 block text-slate-400", children: "Red = forecast danger; orange = warning. Intersecting mapped roads are blocked or penalized. These are forecasts, not street-level confirmation." }), inundationStatus.loading ? (_jsxs("span", { className: "inline-flex items-center gap-1.5 text-sky-300", children: [_jsx(Loader2, { className: "h-3.5 w-3.5 animate-spin", "aria-hidden": "true" }), "Downloading extent ", inundationStatus.loaded, "/", inundationStatus.total, " from CWC\u2026"] })) : inundationStatus.error ? (_jsx("span", { className: "text-rose-300", children: inundationStatus.error })) : inundationStatus.loaded > 0 ? (_jsxs("span", { className: "text-emerald-300", children: ["Showing ", inundationStatus.loaded, " nearby CWC forecast extent", inundationStatus.loaded === 1 ? '' : 's', "."] })) : (_jsx("span", { className: "text-slate-400", children: "No CWC stations loaded yet \u2014 enable CWC stations first." }))] })), _jsx(LayerToggleRow, { icon: RouteIcon, tileClass: "bg-violet-500/15 text-violet-300 ring-violet-400/30", title: "Road Graph Skeleton", desc: `${HUBBALLI_GRAPH.nodes.length} nodes · ${HUBBALLI_GRAPH.edges.length} segments`, checked: layers.graph, onChange: () => toggleLayer('graph') })] }), _jsx("p", { className: "eyebrow mt-5 mb-2 text-slate-400", children: "Legend" }), _jsx("ul", { className: "grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-slate-300", children: LEGEND_ITEMS.map((item) => (_jsxs("li", { className: "flex items-center gap-1.5", children: [_jsx("span", { className: `h-2.5 w-2.5 shrink-0 rounded-full ${item.swatchClass}`, "aria-hidden": "true" }), item.label] }, item.label))) })] }))] })] }));
}
