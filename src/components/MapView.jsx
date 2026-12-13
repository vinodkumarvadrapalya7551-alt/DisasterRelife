import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { HUBBALLI_GRAPH } from '../routing/graph';
import { useAppStore } from '../store/useAppStore';
const TILE_SOURCES = {
    dark: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        className: 'tile-dark-mode',
    },
    light: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
    satellite: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
    },
};
export function MapView({ center = [15.3568, 75.1335], zoom = 14, className = 'h-full w-full', showGraphLines = false, baseStyle = 'dark', onMapClick, onMapReady, children, }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const [mapInstance, setMapInstance] = useState(null);
    const tileLayerRef = useRef(null);
    const graphLayerRef = useRef(null);
    const onClickRef = useRef(onMapClick);
    onClickRef.current = onMapClick;
    const isOnline = useAppStore((s) => s.isOnline);
    useEffect(() => {
        if (!containerRef.current || mapRef.current)
            return;
        const map = L.map(containerRef.current, {
            center,
            zoom,
            zoomControl: false,
            attributionControl: true,
        });
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        const graphLayer = L.layerGroup().addTo(map);
        graphLayerRef.current = graphLayer;
        map.on('click', (e) => {
            onClickRef.current?.(e.latlng.lat, e.latlng.lng);
        });
        mapRef.current = map;
        setMapInstance(map);
        onMapReady?.(map);
        return () => {
            map.remove();
            mapRef.current = null;
            setMapInstance(null);
            tileLayerRef.current = null;
            graphLayerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // Manage base tile layer cleanly: only attach when online, swap on style change.
    // Never bulk-download tiles; offline mode draws the vector road graph instead.
    useEffect(() => {
        const map = mapRef.current;
        if (!map)
            return;
        if (tileLayerRef.current) {
            tileLayerRef.current.remove();
            tileLayerRef.current = null;
        }
        if (isOnline) {
            const source = TILE_SOURCES[baseStyle];
            const tileLayer = L.tileLayer(source.url, {
                attribution: source.attribution,
                className: source.className,
                maxZoom: 19,
            });
            tileLayer.addTo(map);
            tileLayerRef.current = tileLayer;
        }
    }, [isOnline, baseStyle]);
    // Render vector road graph lines when offline OR when showGraphLines is toggled on
    useEffect(() => {
        const layer = graphLayerRef.current;
        if (!layer)
            return;
        layer.clearLayers();
        if (isOnline && !showGraphLines)
            return;
        const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]));
        for (const edge of HUBBALLI_GRAPH.edges) {
            const a = nodeMap.get(edge.from);
            const b = nodeMap.get(edge.to);
            if (!a || !b)
                continue;
            L.polyline([
                [a.lat, a.lng],
                [b.lat, b.lng],
            ], {
                color: edge.isBridge ? '#38bdf8' : edge.oneWay ? '#a78bfa' : '#475569',
                weight: !isOnline ? 3 : 2,
                opacity: !isOnline ? 0.75 : 0.45,
                dashArray: edge.oneWay ? '5 5' : undefined,
            })
                .bindTooltip(`${edge.name ?? edge.id} (${edge.metres}m${edge.oneWay ? ' · 1-way' : ''})`, {
                sticky: true,
            })
                .addTo(layer);
        }
        if (!isOnline || showGraphLines) {
            for (const node of HUBBALLI_GRAPH.nodes) {
                L.circleMarker([node.lat, node.lng], {
                    radius: !isOnline ? 3.5 : 2.5,
                    color: '#94a3b8',
                    fillColor: '#0f172a',
                    fillOpacity: 1,
                    weight: 1.5,
                }).addTo(layer);
            }
        }
    }, [isOnline, showGraphLines]);
    return (_jsxs("div", { className: `relative overflow-hidden ${className}`, children: [_jsx("div", { ref: containerRef, className: "h-full w-full" }), mapInstance && children ? children(mapInstance) : null] }));
}
