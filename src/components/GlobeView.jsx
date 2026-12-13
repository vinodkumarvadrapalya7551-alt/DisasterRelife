import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import Globe from 'react-globe.gl';
export function GlobeView({ center = [20.5937, 78.9629], zoom = 2.5, className = 'h-full w-full', onGlobeReady, }) {
    const globeRef = useRef(null);
    useEffect(() => {
        if (globeRef.current && onGlobeReady) {
            onGlobeReady(globeRef.current);
        }
    }, [onGlobeReady]);
    useEffect(() => {
        if (globeRef.current) {
            globeRef.current.pointOfView({
                lat: center[0],
                lng: center[1],
                altitude: zoom * 2.5,
                duration: 1000,
            });
        }
    }, [center, zoom]);
    return (_jsx("div", { className: `relative overflow-hidden ${className}`, children: _jsx(Globe, { ref: globeRef, globeImageUrl: "//unpkg.com/three-globe/example/img/earth-night.jpg", backgroundImageUrl: "//unpkg.com/three-globe/example/img/night-sky.png", showAtmosphere: true, atmosphereColor: "#3a5ba0", atmosphereAltitude: 0.15, onGlobeClick: (_e, coords) => {
                console.log('Globe clicked:', coords);
            } }) }));
}
