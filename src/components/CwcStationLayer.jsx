import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { assessCwcStation, distanceKm } from '../data/cwc';
const STATUS_COLORS = {
    normal: '#34d399',
    warning: '#f59e0b',
    danger: '#fb7185',
    unknown: '#94a3b8',
};
function escapeText(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function fmtLevel(v) {
    return v === null ? '—' : `${v.toFixed(2)} m`;
}
export function CwcStationLayer({ map, stations, source, fetchedAt, center }) {
    const [centerLat, centerLng] = center;
    const layerRef = useRef(null);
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
        if (stations.length === 0)
            return;
        const now = new Date();
        for (const station of stations) {
            const a = assessCwcStation(station, now);
            const color = STATUS_COLORS[a.currentStatus];
            const pulsing = a.currentStatus === 'warning' || a.currentStatus === 'danger';
            const icon = L.divIcon({
                className: 'cwc-station-marker-icon',
                html: `
          <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
            ${pulsing ? `<span class="pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:${color};"></span>` : ''}
            <span style="position:relative;width:11px;height:11px;border-radius:9999px;background:${color};border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.6);"></span>
          </div>
        `,
                iconSize: [18, 18],
                iconAnchor: [9, 9],
            });
            L.marker([station.lat, station.lng], { icon })
                .bindPopup(`<div style="min-width:215px;font-size:12px;line-height:1.5;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
              <span style="width:8px;height:8px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span>
              <span style="font-family:Manrope,sans-serif;font-weight:800;font-size:13px;color:#f8fafc;">${escapeText(station.name)}</span>
            </div>
            <div style="color:#94a3b8;margin-bottom:7px;">${escapeText(station.state)} · ${escapeText(station.basin)}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px;">
              <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:6px 8px;color:#cbd5e1;">Level now<br/><strong style="color:#f8fafc;font-size:13px;">${fmtLevel(a.currentLevel)}</strong><br/><span style="color:#64748b;font-size:10px;">${escapeText(a.currentAt ?? '')}</span></div>
              <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:6px 8px;color:#cbd5e1;">48h peak<br/><strong style="color:${STATUS_COLORS[a.peakStatus]};font-size:13px;">${fmtLevel(a.peakLevel)}</strong><br/><span style="color:#64748b;font-size:10px;">${escapeText(a.peakAt ?? '')}</span></div>
            </div>
            <div style="color:#94a3b8;">Warning <strong style="color:#fbbf24;">${fmtLevel(station.warningLevel)}</strong> · Danger <strong style="color:#fb7185;">${fmtLevel(station.dangerLevel)}</strong></div>
            <div style="color:#94a3b8;margin-bottom:7px;">${distanceKm(centerLat, centerLng, station.lat, station.lng)} km from selected location</div>
            <a href="/cwc" style="color:#22d3ee;font-weight:700;text-decoration:none;">Open Flood Watch →</a>
            <div style="color:#475569;font-size:10px;margin-top:4px;">Source: Central Water Commission · ${source === 'cache' ? 'saved snapshot' : source === 'live' ? 'live feed' : 'unknown'}${fetchedAt ? ` · retrieved ${escapeText(new Date(fetchedAt).toLocaleString())}` : ''}</div>
          </div>`)
                .addTo(group);
        }
    }, [stations, source, fetchedAt, centerLat, centerLng]);
    return null;
}
