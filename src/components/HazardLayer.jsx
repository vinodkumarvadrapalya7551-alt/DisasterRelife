import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { HUBBALLI_GRAPH } from '../routing/graph';
function escapeText(value) {
    if (!value)
        return '';
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
export function HazardLayer({ map, hazards, includePending = false, includeConfirmed = true }) {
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
        const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]));
        const edgeMap = new Map(HUBBALLI_GRAPH.edges.map((e) => [e.id, e]));
        const visibleHazards = hazards.filter((h) => {
            if (includeConfirmed && h.status === 'confirmed')
                return true;
            if (includePending && h.status === 'pending')
                return true;
            return false;
        });
        for (const h of visibleHazards) {
            const isPending = h.status === 'pending';
            const isBlocking = h.severity === 'high' || h.category === 'blocked_bridge' || h.category === 'power_line';
            const color = isPending
                ? '#38bdf8'
                : isBlocking
                    ? '#f43f5e'
                    : h.severity === 'medium'
                        ? '#fb923c'
                        : '#fbbf24';
            // Highlight affected road segment if mapped to an edge
            if (h.edge_id) {
                const edge = edgeMap.get(h.edge_id);
                if (edge) {
                    const from = nodeMap.get(edge.from);
                    const to = nodeMap.get(edge.to);
                    if (from && to) {
                        L.polyline([
                            [from.lat, from.lng],
                            [to.lat, to.lng],
                        ], {
                            color,
                            weight: isBlocking ? 7 : 5,
                            opacity: isPending ? 0.55 : 0.9,
                            dashArray: isPending ? '6 6' : isBlocking ? '10 6' : undefined,
                        }).addTo(group);
                    }
                }
            }
            const icon = L.divIcon({
                className: 'hazard-marker-icon',
                html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:30px;height:30px;">
            <span style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.25;" class="${!isPending && isBlocking ? 'pulse-ring' : ''}"></span>
            <div style="width:26px;height:26px;border-radius:9999px;background:#0a101d;border:2.5px solid ${color};display:flex;align-items:center;justify-content:center;color:${color};font-family:Manrope,sans-serif;font-weight:800;font-size:13px;box-shadow:0 0 0 3px ${color}30,0 6px 16px rgba(0,0,0,0.55);">
              ${isPending ? '?' : '!'}
            </div>
          </div>
        `,
                iconSize: [30, 30],
                iconAnchor: [15, 15],
            });
            const edgeName = h.edge_id ? edgeMap.get(h.edge_id)?.name ?? h.edge_id : 'Unassigned segment';
            const safeNote = escapeText(h.note);
            const effectText = isPending
                ? 'Pending verification (no routing effect yet)'
                : isBlocking
                    ? 'Edge removed from routing'
                    : h.severity === 'medium'
                        ? 'Travel cost × 3'
                        : 'Travel cost × 1.3';
            L.marker([h.lat, h.lng], { icon })
                .bindPopup(`<div style="min-width:215px;font-size:12px;line-height:1.5;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;">
              <span style="padding:2px 8px;border-radius:9999px;background:${color}24;color:${color};font-weight:700;font-size:10px;letter-spacing:0.06em;text-transform:uppercase;border:1px solid ${color}55;">${escapeText(h.category.replace('_', ' '))}</span>
              <span style="color:#94a3b8;font-weight:600;font-size:10px;text-transform:uppercase;letter-spacing:0.06em;">${escapeText(h.severity)} severity</span>
            </div>
            <div style="font-weight:700;font-size:13px;color:#f8fafc;margin-bottom:3px;">${escapeText(edgeName)}</div>
            <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1;">
              <span style="width:7px;height:7px;border-radius:9999px;background:${color};display:inline-block;flex-shrink:0;"></span>
              <span><strong style="color:#f1f5f9;">Routing:</strong> ${effectText}</span>
            </div>
            ${safeNote ? `<div style="color:#e2e8f0;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);padding:7px 9px;border-radius:10px;margin-top:8px;">${safeNote}</div>` : ''}
          </div>`)
                .addTo(group);
        }
    }, [hazards, includePending, includeConfirmed]);
    return null;
}
