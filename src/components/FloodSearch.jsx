import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Search, X, MapPin } from 'lucide-react';
import { useState, useCallback, useMemo } from 'react';
import { assessCwcStation } from '../data/cwc';
import { useAppStore } from '../store/useAppStore';
const FLOOD_STATUS_PRIORITY = {
    danger: 3,
    warning: 2,
    normal: 1,
    unknown: 0,
};
const INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];
const MAJOR_CITIES = [
    { name: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lng: 72.8777 },
    { name: 'Delhi', state: 'Delhi', lat: 28.7041, lng: 77.1025 },
    { name: 'Bangalore', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
    { name: 'Hyderabad', state: 'Telangana', lat: 17.3850, lng: 78.4867 },
    { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
    { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639 },
    { name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714 },
    { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
    { name: 'Surat', state: 'Gujarat', lat: 21.1702, lng: 72.8311 },
    { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
    { name: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
    { name: 'Kanpur', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319 },
    { name: 'Nagpur', state: 'Maharashtra', lat: 21.1458, lng: 79.0882 },
    { name: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577 },
    { name: 'Thane', state: 'Maharashtra', lat: 19.2183, lng: 72.9781 },
    { name: 'Bhopal', state: 'Madhya Pradesh', lat: 23.2599, lng: 77.4126 },
    { name: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.6868, lng: 83.2185 },
    { name: 'Pimpri-Chinchwad', state: 'Maharashtra', lat: 18.6298, lng: 73.7997 },
    { name: 'Patna', state: 'Bihar', lat: 25.5941, lng: 85.1376 },
    { name: 'Vadodara', state: 'Gujarat', lat: 22.3072, lng: 73.1812 },
    { name: 'Ghaziabad', state: 'Uttar Pradesh', lat: 28.6692, lng: 77.4538 },
    { name: 'Ludhiana', state: 'Punjab', lat: 30.9010, lng: 75.8573 },
    { name: 'Agra', state: 'Uttar Pradesh', lat: 27.1767, lng: 78.0081 },
    { name: 'Nashik', state: 'Maharashtra', lat: 19.9975, lng: 73.7898 },
    { name: 'Faridabad', state: 'Haryana', lat: 28.4089, lng: 77.3178 },
    { name: 'Meerut', state: 'Uttar Pradesh', lat: 28.9845, lng: 77.7064 },
    { name: 'Rajkot', state: 'Gujarat', lat: 22.3039, lng: 70.8022 },
    { name: 'Kalyan-Dombivli', state: 'Maharashtra', lat: 19.2437, lng: 73.1355 },
    { name: 'Vasai-Virar', state: 'Maharashtra', lat: 19.4911, lng: 72.8054 },
    { name: 'Varanasi', state: 'Uttar Pradesh', lat: 25.3176, lng: 82.9739 },
    { name: 'Srinagar', state: 'Jammu and Kashmir', lat: 34.0837, lng: 74.7973 },
    { name: 'Aurangabad', state: 'Maharashtra', lat: 19.8762, lng: 75.3433 },
    { name: 'Dhanbad', state: 'Jharkhand', lat: 23.7957, lng: 86.4304 },
    { name: 'Amritsar', state: 'Punjab', lat: 31.6340, lng: 74.8723 },
    { name: 'Navi Mumbai', state: 'Maharashtra', lat: 19.0330, lng: 73.0297 },
    { name: 'Allahabad', state: 'Uttar Pradesh', lat: 25.4358, lng: 81.8463 },
    { name: 'Howrah', state: 'West Bengal', lat: 22.5958, lng: 88.2636 },
    { name: 'Gwalior', state: 'Madhya Pradesh', lat: 26.2183, lng: 78.1828 },
    { name: 'Jabalpur', state: 'Madhya Pradesh', lat: 23.1815, lng: 79.9864 },
    { name: 'Coimbatore', state: 'Tamil Nadu', lat: 11.0168, lng: 76.9558 },
    { name: 'Vijayawada', state: 'Andhra Pradesh', lat: 16.5062, lng: 80.6480 },
    { name: 'Jodhpur', state: 'Rajasthan', lat: 26.2389, lng: 73.0243 },
    { name: 'Madurai', state: 'Tamil Nadu', lat: 9.9252, lng: 78.1198 },
    { name: 'Raipur', state: 'Chhattisgarh', lat: 21.2514, lng: 81.6296 },
    { name: 'Kota', state: 'Rajasthan', lat: 25.2138, lng: 75.8648 },
    { name: 'Guwahati', state: 'Assam', lat: 26.1445, lng: 91.7362 },
    { name: 'Chandigarh', state: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
    { name: 'Solapur', state: 'Maharashtra', lat: 17.6599, lng: 75.9064 },
    { name: 'Hubballi-Dharwad', state: 'Karnataka', lat: 15.3568, lng: 75.1335 },
    { name: 'Mysore', state: 'Karnataka', lat: 12.2958, lng: 76.6394 },
    { name: 'Tiruchirappalli', state: 'Tamil Nadu', lat: 10.7905, lng: 78.7047 },
    { name: 'Bareilly', state: 'Uttar Pradesh', lat: 28.3670, lng: 79.4304 },
    { name: 'Aligarh', state: 'Uttar Pradesh', lat: 27.8974, lng: 78.0880 },
    { name: 'Tiruppur', state: 'Tamil Nadu', lat: 11.1085, lng: 77.3411 },
    { name: 'Gurgaon', state: 'Haryana', lat: 28.4595, lng: 77.0266 },
    { name: 'Moradabad', state: 'Uttar Pradesh', lat: 28.8386, lng: 78.7733 },
    { name: 'Jalandhar', state: 'Punjab', lat: 31.3260, lng: 75.5762 },
    { name: 'Bhubaneswar', state: 'Odisha', lat: 20.2961, lng: 85.8245 },
    { name: 'Salem', state: 'Tamil Nadu', lat: 11.6643, lng: 78.1460 },
    { name: 'Warangal', state: 'Telangana', lat: 17.9784, lng: 79.5941 },
    { name: 'Guntur', state: 'Andhra Pradesh', lat: 16.3067, lng: 80.4365 },
    { name: 'Bhiwandi', state: 'Maharashtra', lat: 19.2813, lng: 73.0533 },
    { name: 'Saharanpur', state: 'Uttar Pradesh', lat: 29.9640, lng: 77.5460 },
    { name: 'Gorakhpur', state: 'Uttar Pradesh', lat: 26.7606, lng: 83.3732 },
    { name: 'Bikaner', state: 'Rajasthan', lat: 28.0229, lng: 73.3119 },
    { name: 'Amravati', state: 'Maharashtra', lat: 20.9374, lng: 77.7796 },
    { name: 'Noida', state: 'Uttar Pradesh', lat: 28.5355, lng: 77.3910 },
    { name: 'Jamshedpur', state: 'Jharkhand', lat: 22.8046, lng: 86.2029 },
    { name: 'Bhilai', state: 'Chhattisgarh', lat: 21.1938, lng: 81.3509 },
    { name: 'Cuttack', state: 'Odisha', lat: 20.4625, lng: 85.8828 },
    { name: 'Firozabad', state: 'Uttar Pradesh', lat: 27.1592, lng: 78.3957 },
    { name: 'Kochi', state: 'Kerala', lat: 9.9312, lng: 76.2673 },
    { name: 'Nellore', state: 'Andhra Pradesh', lat: 14.4426, lng: 79.9865 },
    { name: 'Bhavnagar', state: 'Gujarat', lat: 21.7645, lng: 72.1519 },
    { name: 'Dehradun', state: 'Uttarakhand', lat: 30.3165, lng: 78.0322 },
    { name: 'Durgapur', state: 'West Bengal', lat: 23.5204, lng: 87.3119 },
    { name: 'Asansol', state: 'West Bengal', lat: 23.6739, lng: 86.9524 },
    { name: 'Rourkela', state: 'Odisha', lat: 22.2604, lng: 84.8536 },
    { name: 'Nanded', state: 'Maharashtra', lat: 19.1383, lng: 77.3210 },
    { name: 'Kolhapur', state: 'Maharashtra', lat: 16.7050, lng: 74.2433 },
    { name: 'Ajmer', state: 'Rajasthan', lat: 26.4499, lng: 74.6399 },
    { name: 'Akola', state: 'Maharashtra', lat: 20.7002, lng: 77.0082 },
    { name: 'Gulbarga', state: 'Karnataka', lat: 17.3297, lng: 76.8343 },
    { name: 'Jamnagar', state: 'Gujarat', lat: 22.4707, lng: 70.0577 },
    { name: 'Ujjain', state: 'Madhya Pradesh', lat: 23.1765, lng: 75.7885 },
    { name: 'Loni', state: 'Uttar Pradesh', lat: 28.7500, lng: 77.2889 },
    { name: 'Siliguri', state: 'West Bengal', lat: 26.7271, lng: 88.3953 },
    { name: 'Jhansi', state: 'Uttar Pradesh', lat: 25.4484, lng: 78.5685 },
    { name: 'Ulhasnagar', state: 'Maharashtra', lat: 19.2215, lng: 73.1645 },
    { name: 'Jammu', state: 'Jammu and Kashmir', lat: 32.7266, lng: 74.8570 },
    { name: 'Sangli-Miraj', state: 'Maharashtra', lat: 16.8524, lng: 74.5815 },
    { name: 'Mangalore', state: 'Karnataka', lat: 12.9141, lng: 74.8560 },
    { name: 'Erode', state: 'Tamil Nadu', lat: 11.3410, lng: 77.7172 },
    { name: 'Belgaum', state: 'Karnataka', lat: 15.8497, lng: 74.4977 },
    { name: 'Ambattur', state: 'Tamil Nadu', lat: 13.1143, lng: 80.1548 },
    { name: 'Tirunelveli', state: 'Tamil Nadu', lat: 8.7139, lng: 77.7567 },
    { name: 'Malegaon', state: 'Maharashtra', lat: 20.5579, lng: 74.5287 },
    { name: 'Gaya', state: 'Bihar', lat: 24.7914, lng: 84.9995 },
    { name: 'Jalgaon', state: 'Maharashtra', lat: 21.0077, lng: 75.5626 },
    { name: 'Udaipur', state: 'Rajasthan', lat: 24.5854, lng: 73.7125 },
    { name: 'Maheshtala', state: 'West Bengal', lat: 22.5065, lng: 88.2485 },
];
function haversineDistance(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}
function normalizePlaceName(value) {
    return value.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ');
}
function makeSearchResult({ id, kind, label, description, lat, lng, station, status: requestedStatus, distanceKm = null, }) {
    const assessment = station ? assessCwcStation(station) : null;
    return {
        id,
        kind,
        label,
        description,
        lat,
        lng,
        station,
        status: requestedStatus ?? assessment?.currentStatus ?? 'unknown',
        stationStatus: assessment?.currentStatus ?? 'unknown',
        currentLevel: assessment?.currentLevel ?? null,
        currentAt: assessment?.currentAt ?? null,
        distanceKm,
    };
}
export function FloodSearch({ onLocationSelect, }) {
    const cwcStations = useAppStore((s) => s.cwcStations);
    const cwcSource = useAppStore((s) => s.cwcSource);
    const cwcFetchedAt = useAppStore((s) => s.cwcFetchedAt);
    const [query, setQuery] = useState('');
    const [searchType, setSearchType] = useState('station');
    const [results, setResults] = useState([]);
    const [showResults, setShowResults] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const filteredStations = useMemo(() => {
        if (!query.trim())
            return [];
        const q = query.trim().toLowerCase();
        return cwcStations.filter((s) => s.name.toLowerCase().includes(q) ||
            s.state.toLowerCase().includes(q) ||
            s.basin.toLowerCase().includes(q));
    }, [cwcStations, query]);
    const filteredCities = useMemo(() => {
        if (!query.trim())
            return [];
        const q = query.trim().toLowerCase();
        return MAJOR_CITIES.filter((c) => c.name.toLowerCase().includes(q) ||
            c.state.toLowerCase().includes(q));
    }, [query]);
    const filteredStates = useMemo(() => {
        if (!query.trim())
            return [];
        const q = query.trim().toLowerCase();
        return INDIAN_STATES.filter((s) => s.toLowerCase().includes(q));
    }, [query]);
    const handleSearch = useCallback(() => {
        if (!query.trim()) {
            setResults([]);
            return;
        }
        if (searchType === 'station') {
            const stationResults = filteredStations.map((station) => makeSearchResult({
                id: station.id,
                kind: 'station',
                label: station.name,
                description: `${station.state} · ${station.basin} · CWC monitoring station`,
                lat: station.lat,
                lng: station.lng,
                station,
            }));
            setResults(stationResults);
        }
        else if (searchType === 'city') {
            const cityResults = filteredCities.map((city) => {
                let nearestStation = null;
                let nearestDistance = Infinity;
                for (const station of cwcStations) {
                    const distance = haversineDistance(city.lat, city.lng, station.lat, station.lng);
                    if (distance < nearestDistance) {
                        nearestStation = station;
                        nearestDistance = distance;
                    }
                }
                return makeSearchResult({
                    id: `city-${city.name}`,
                    kind: 'city',
                    label: city.name,
                    description: nearestStation
                        ? `Nearest CWC station: ${nearestStation.name} · ${nearestStation.state}`
                        : `${city.state} · No nearby CWC station in the saved feed`,
                    lat: city.lat,
                    lng: city.lng,
                    station: nearestStation,
                    status: 'unknown',
                    distanceKm: Number.isFinite(nearestDistance) ? Math.round(nearestDistance) : null,
                });
            });
            setResults(cityResults);
        }
        else {
            const stateResults = filteredStates.flatMap((state) => {
                const stateStations = cwcStations.filter((station) => normalizePlaceName(station.state) === normalizePlaceName(state));
                if (stateStations.length === 0)
                    return [];
                const worstStation = stateStations.reduce((worst, station) => {
                    return FLOOD_STATUS_PRIORITY[assessCwcStation(station).currentStatus] >
                        FLOOD_STATUS_PRIORITY[assessCwcStation(worst).currentStatus]
                        ? station
                        : worst;
                });
                return [
                    makeSearchResult({
                        id: `state-${state}`,
                        kind: 'state',
                        label: state,
                        description: `Highest monitored station alert: ${worstStation.name}`,
                        lat: worstStation.lat,
                        lng: worstStation.lng,
                        station: worstStation,
                    }),
                ];
            });
            setResults(stateResults);
        }
        setShowResults(true);
        setSelectedIndex(-1);
    }, [query, searchType, filteredStations, filteredCities, filteredStates, cwcStations]);
    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
        }
        else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((prev) => Math.max(prev - 1, 0));
        }
        else if (e.key === 'Enter' && selectedIndex >= 0) {
            const result = results[selectedIndex];
            if (result) {
                onLocationSelect?.(result.lat, result.lng, result.label);
            }
            setShowResults(false);
        }
        else if (e.key === 'Escape') {
            setShowResults(false);
        }
    };
    const handleResultClick = (result) => {
        onLocationSelect?.(result.lat, result.lng, result.label);
        setShowResults(false);
        setQuery('');
    };
    const getStatusColor = (status) => {
        switch (status) {
            case 'danger': return 'text-rose-300 bg-rose-500/15 ring-rose-400/35';
            case 'warning': return 'text-amber-300 bg-amber-500/15 ring-amber-400/35';
            case 'normal': return 'text-emerald-300 bg-emerald-500/15 ring-emerald-400/35';
            default: return 'text-slate-300 bg-white/8 ring-white/15';
        }
    };
    const getStatusLabel = (status) => {
        switch (status) {
            case 'danger': return 'DANGER';
            case 'warning': return 'WARNING';
            case 'normal': return 'NORMAL';
            default: return 'NO DATA';
        }
    };
    const getResultStatusLabel = (result) => {
        if (result.kind === 'city') {
            return result.station ? 'NO CITY READING' : 'NO STATION DATA';
        }
        if (result.kind === 'state' && result.status !== 'unknown') {
            return `HIGHEST ${getStatusLabel(result.status)}`;
        }
        return getStatusLabel(result.status);
    };
    return (_jsxs("div", { className: "space-y-2", children: [_jsxs("div", { className: "space-y-2", children: [_jsxs("select", { value: searchType, onChange: (e) => {
                            setSearchType(e.target.value);
                            setResults([]);
                            setShowResults(false);
                        }, className: "select w-full text-xs", "aria-label": "Search type", children: [_jsx("option", { value: "station", children: "CWC monitoring station" }), _jsx("option", { value: "city", children: "City" }), _jsx("option", { value: "state", children: "State" })] }), _jsxs("div", { className: "flex min-w-0 gap-2", children: [_jsxs("div", { className: "relative min-w-0 flex-1", children: [_jsx(Search, { className: "pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500", "aria-hidden": "true" }), _jsx("input", { type: "search", value: query, onChange: (e) => setQuery(e.target.value), onKeyDown: handleKeyDown, onFocus: () => query && handleSearch(), placeholder: "Search across India\u2026", "aria-label": "Search CWC stations, cities, and states across India", className: "input pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden", autoComplete: "off" }), query && (_jsx("button", { type: "button", onClick: () => { setQuery(''); setResults([]); setShowResults(false); }, "aria-label": "Clear search", className: "absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white", children: _jsx(X, { className: "h-4 w-4", "aria-hidden": "true" }) }))] }), _jsx("button", { type: "button", onClick: handleSearch, disabled: !query.trim(), className: "btn btn-primary shrink-0 whitespace-nowrap", children: "Search" })] })] }), _jsxs("p", { className: "text-[11px] leading-relaxed text-slate-400", children: ["CWC station readings and forecast extents are shown at their published locations, not as street-level measurements.", cwcFetchedAt && (_jsxs("span", { className: "block text-slate-500", children: [cwcSource === 'cache' ? 'Saved snapshot' : 'Feed updated', " \u00B7 ", new Date(cwcFetchedAt).toLocaleString()] }))] }), showResults && results.length > 0 && (_jsx("div", { className: "glass animate-scale-in max-h-72 overflow-y-auto", role: "listbox", "aria-label": "Search results", children: results.map((result, index) => (_jsxs("button", { type: "button", onClick: () => handleResultClick(result), onMouseEnter: () => setSelectedIndex(index), className: `w-full flex flex-col gap-1.5 p-3 text-left transition ${index === selectedIndex ? 'bg-cyan-500/10 border-l-2 border-cyan-400' : 'hover:bg-white/5'}`, role: "option", "aria-selected": index === selectedIndex, children: [_jsxs("div", { className: "flex items-start justify-between gap-2", children: [_jsxs("div", { className: "min-w-0 flex-1", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(MapPin, { className: "h-3.5 w-3.5 text-cyan-300 shrink-0", "aria-hidden": "true" }), _jsx("span", { className: "truncate font-bold text-white", children: result.label })] }), _jsx("p", { className: "mt-0.5 truncate text-[11px] text-slate-400", children: result.description })] }), _jsx("span", { className: `inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-wide uppercase ring-1 ${getStatusColor(result.status)}`, children: getResultStatusLabel(result) })] }), _jsx("div", { className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300", children: result.station ? (_jsxs(_Fragment, { children: [_jsxs("span", { className: "flex items-center gap-1", children: [_jsx("span", { className: "font-mono text-white", children: result.currentLevel !== null ? result.currentLevel.toFixed(2) : '—' }), _jsxs("span", { className: "text-slate-500", children: ["m ", result.kind === 'city' ? 'nearest station level' : 'CWC level'] })] }), result.kind === 'city' && (_jsxs("span", { className: "text-slate-300", children: ["Station status: ", getStatusLabel(result.stationStatus)] })), result.station.warningLevel !== null && (_jsxs("span", { className: "flex items-center gap-1 text-amber-300", children: ["WL ", result.station.warningLevel.toFixed(2), "m"] })), result.station.dangerLevel !== null && (_jsxs("span", { className: "flex items-center gap-1 text-rose-300", children: ["DL ", result.station.dangerLevel.toFixed(2), "m"] })), result.currentAt && (_jsxs("span", { className: "text-slate-400", children: ["at ", new Date(result.currentAt.replace(' ', 'T')).toLocaleString()] })), result.distanceKm !== null && (_jsxs("span", { className: "flex items-center gap-1 text-slate-400", children: ["nearest station ~", result.distanceKm, " km away"] }))] })) : (_jsx("span", { className: "text-slate-400", children: "No CWC station reading is available for this location in the feed." })) })] }, result.id))) })), showResults && results.length === 0 && query.trim() && (_jsxs("div", { className: "glass animate-scale-in p-4 text-center", children: [_jsx(Search, { className: "mx-auto h-8 w-8 text-slate-400", "aria-hidden": "true" }), _jsxs("p", { className: "mt-2 text-sm text-slate-400", children: ["No flood locations found for \"", query, "\""] }), _jsx("p", { className: "mt-1 text-xs text-slate-500", children: "Try a different search term or search type" })] }))] }));
}
