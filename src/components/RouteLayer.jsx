import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { HUBBALLI_GRAPH } from '../routing/graph';
export function RouteLayer({ map, userLocation, snappedNodeId, primary, backup, }) {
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
        // Draw backup route first (underneath)
        if (backup && backup.nodePath.length > 0) {
            const backupCoords = backup.nodePath
                .map((id) => nodeMap.get(id))
                .filter((n) => Boolean(n))
                .map((n) => [n.lat, n.lng]);
            if (backupCoords.length >= 2) {
                L.polyline(backupCoords, {
                    color: '#38bdf8',
                    weight: 4,
                    opacity: 0.5,
                    dashArray: '8 8',
                    className: 'route-flow',
                })
                    .bindTooltip(`Backup route: ${backup.shelter.name}`, {
                    sticky: true,
                    className: 'dr-route-tooltip',
                })
                    .addTo(group);
            }
        }
        // Draw primary safe route
        if (primary && primary.nodePath.length > 0) {
            const routeCoords = primary.nodePath
                .map((id) => nodeMap.get(id))
                .filter((n) => Boolean(n))
                .map((n) => [n.lat, n.lng]);
            // Connector from user pin to snapped road node
            if (snappedNodeId) {
                const snapped = nodeMap.get(snappedNodeId);
                if (snapped) {
                    L.polyline([
                        [userLocation.lat, userLocation.lng],
                        [snapped.lat, snapped.lng],
                    ], {
                        color: '#94a3b8',
                        weight: 3,
                        opacity: 0.7,
                        dashArray: '4 6',
                    }).addTo(group);
                }
            }
            if (routeCoords.length >= 2) {
                // Outer glow
                L.polyline(routeCoords, {
                    color: '#10b981',
                    weight: 11,
                    opacity: 0.24,
                }).addTo(group);
                // Core safe route line
                L.polyline(routeCoords, {
                    color: '#34d399',
                    weight: 5,
                    opacity: 0.95,
                    lineCap: 'round',
                    lineJoin: 'round',
                })
                    .bindTooltip(`Safe route to ${primary.shelter.name} (${primary.totalMetres}m)`, {
                    sticky: true,
                    className: 'dr-route-tooltip',
                })
                    .addTo(group);
            }
        }
        // User location marker
        const userIcon = L.divIcon({
            className: 'user-pin-icon',
            html: `
        <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
          <span class="pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:#38bdf8;"></span>
          <span style="width:14px;height:14px;border-radius:9999px;background:#0ea5e9;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.6);"></span>
        </div>
      `,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
        });
        L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
            .bindTooltip('Your location (tap map to move)', {
            direction: 'top',
            className: 'dr-route-tooltip',
        })
            .addTo(group);
    }, [userLocation, snappedNodeId, primary, backup]);
    return null;
}
