import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { assessCwcStation, distanceKm, nearestCwcStations } from '../data/cwc';
import { getFloodRiskEdges } from '../routing/floodRisk';
const MAX_STATIONS = 3;
const geoJsonCache = new Map();
/**
 * Official CWC flood-inundation extent polygons (GeoJSON published by
 * aff.india-water.gov.in via inf.cwc.gov.in). Fetched on demand for at most
 * MAX_STATIONS stations nearest to the selected location because each extent
 * file is several MB.
 */
export function FloodExtentLayer({ map, stations, center, onStatus, onRiskEdges }) {
    const [centerLat, centerLng] = center;
    const layerRef = useRef(null);
    const statusRef = useRef(onStatus);
    const riskEdgesRef = useRef(onRiskEdges);
    statusRef.current = onStatus;
    riskEdgesRef.current = onRiskEdges;
    useEffect(() => {
        const group = L.layerGroup().addTo(map);
        layerRef.current = group;
        return () => {
            group.remove();
            layerRef.current = null;
        };
    }, [map]);
    useEffect(() => {
        const group = layerRef.current;
        if (!group)
            return;
        group.clearLayers();
        riskEdgesRef.current?.({ dangerEdgeIds: [], warningEdgeIds: [] });
        const chosen = nearestCwcStations(stations, centerLat, centerLng, MAX_STATIONS);
        if (chosen.length === 0) {
            statusRef.current?.({ loading: false, loaded: 0, total: 0, error: 'No CWC stations loaded yet.' });
            return;
        }
        let cancelled = false;
        statusRef.current?.({ loading: true, loaded: 0, total: chosen.length, error: null });
        let loaded = 0;
        let firstError = null;
        const dangerEdgeIds = new Set();
        const warningEdgeIds = new Set();
        const run = async () => {
            for (const station of chosen) {
                if (cancelled)
                    return;
                const url = station.inundationGeoJsonUrl;
                try {
                    let data = geoJsonCache.get(url);
                    if (!data) {
                        const res = await fetch(url, { headers: { Accept: 'application/geo+json, application/json' } });
                        if (!res.ok)
                            throw new Error(`HTTP ${res.status}`);
                        data = (await res.json());
                        geoJsonCache.set(url, data);
                    }
                    if (cancelled)
                        return;
                    const assessment = assessCwcStation(station);
                    const color = {
                        danger: '#dc2626',
                        warning: '#f97316',
                        normal: '#38bdf8',
                        unknown: '#94a3b8',
                    }[assessment.peakStatus];
                    const zoneLabel = {
                        danger: 'RED FLOOD-RISK ZONE',
                        warning: 'AMBER FLOOD-WATCH ZONE',
                        normal: 'CWC INUNDATION EXTENT',
                        unknown: 'CWC EXTENT · STATUS UNKNOWN',
                    }[assessment.peakStatus];
                    L.geoJSON(data, {
                        style: {
                            color,
                            weight: assessment.peakStatus === 'danger' ? 2.5 : 2,
                            opacity: 0.9,
                            fillColor: color,
                            fillOpacity: assessment.peakStatus === 'danger' ? 0.38 : assessment.peakStatus === 'warning' ? 0.3 : 0.14,
                        },
                    })
                        .bindTooltip(`${zoneLabel} · ${station.name} · ${distanceKm(centerLat, centerLng, station.lat, station.lng)} km from selected location · forecast peak ${assessment.peakLevel?.toFixed(2) ?? '—'} m${assessment.peakAt ? ` at ${assessment.peakAt}` : ''}`, { className: 'dr-route-tooltip', sticky: true })
                        .addTo(group);
                    const risk = getFloodRiskEdges(data, assessment.peakStatus);
                    risk.dangerEdgeIds.forEach((id) => dangerEdgeIds.add(id));
                    risk.warningEdgeIds.forEach((id) => warningEdgeIds.add(id));
                    loaded += 1;
                }
                catch {
                    if (!firstError)
                        firstError = 'Could not download inundation extent from CWC.';
                }
                if (!cancelled) {
                    statusRef.current?.({ loading: true, loaded, total: chosen.length, error: firstError });
                }
            }
            if (!cancelled) {
                riskEdgesRef.current?.({
                    dangerEdgeIds: [...dangerEdgeIds],
                    warningEdgeIds: [...warningEdgeIds].filter((id) => !dangerEdgeIds.has(id)),
                });
                statusRef.current?.({ loading: false, loaded, total: chosen.length, error: firstError });
            }
        };
        void run();
        return () => {
            cancelled = true;
        };
    }, [map, stations, centerLat, centerLng]);
    return null;
}
