export const CWC_PORTAL_URL = 'https://inf.cwc.gov.in/';
export const CWC_API_URL = 'https://inf.cwc.gov.in/api/getCwcData';
export const CWC_CACHE_KEY = 'disasterrelife-cwc-cache-v1';
export const CWC_CACHE_TTL_MS = 15 * 60 * 1000;
export const CWC_FETCH_TIMEOUT_MS = 15000;
export const HUBBALLI_CENTRE = { lat: 15.3568, lng: 75.1335 };
function slugify(value) {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
function toFiniteNumber(value) {
    const n = typeof value === 'string' ? Number(value) : value;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
}
export function parseCwcDate(at) {
    const t = new Date(at.replace(' ', 'T')).getTime();
    return Number.isFinite(t) ? t : null;
}
/**
 * Normalizes the upstream CWC payload
 * (GET https://inf.cwc.gov.in/api/getCwcData -> { success, cwcData: [...] })
 * into DisasterRelife's typed station model. Returns null for malformed input.
 */
export function normalizeCwcPayload(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const root = raw;
    if (root.success === false)
        return null;
    const list = root.cwcData;
    if (!Array.isArray(list))
        return null;
    const stations = [];
    for (const item of list) {
        if (!item || typeof item !== 'object')
            continue;
        const s = item;
        const name = typeof s.name === 'string' ? s.name.trim() : '';
        const lat = toFiniteNumber(s.latitude);
        const lng = toFiniteNumber(s.longitude);
        if (!name || lat === null || lng === null)
            continue;
        const rawLevels = Array.isArray(s.levels) ? s.levels : [];
        const levels = [];
        let inundationGeoJsonUrl = null;
        let placesAtRiskUrl = null;
        for (const entry of rawLevels) {
            if (!entry || typeof entry !== 'object')
                continue;
            const e = entry;
            const level = toFiniteNumber(e.forecast_level);
            const at = typeof e.date === 'string' ? e.date : '';
            if (level !== null && at)
                levels.push({ at, level });
            if (typeof e.geojson === 'string' && e.geojson)
                inundationGeoJsonUrl = e.geojson;
            if (typeof e.Places_Likely_at_risk === 'string' && e.Places_Likely_at_risk) {
                placesAtRiskUrl = e.Places_Likely_at_risk;
            }
        }
        levels.sort((a, b) => (parseCwcDate(a.at) ?? 0) - (parseCwcDate(b.at) ?? 0));
        const state = typeof s.state === 'string' ? s.state : 'Unknown';
        stations.push({
            id: `${slugify(name)}-${slugify(state)}`,
            name,
            state,
            basin: typeof s.basinName === 'string' ? s.basinName : 'Unknown basin',
            subBasin: typeof s.suBasinName === 'string' ? s.suBasinName : '',
            lat,
            lng,
            normalLevel: toFiniteNumber(s.normalLevel),
            warningLevel: toFiniteNumber(s.WarningLevel),
            dangerLevel: toFiniteNumber(s.DangerLevel),
            agency: typeof s.agency === 'string' ? s.agency : 'cwc',
            stationType: typeof s.stationType === 'string' ? s.stationType : '',
            levels,
            inundationGeoJsonUrl,
            placesAtRiskUrl,
        });
    }
    return stations;
}
export function classifyCwcLevel(level, warningLevel, dangerLevel) {
    if (level === null || warningLevel === null || dangerLevel === null)
        return 'unknown';
    if (level >= dangerLevel)
        return 'danger';
    if (level >= warningLevel)
        return 'warning';
    return 'normal';
}
export function currentCwcLevel(station, now = new Date()) {
    if (station.levels.length === 0)
        return null;
    const nowMs = now.getTime();
    let chosen = null;
    for (const point of station.levels) {
        const t = parseCwcDate(point.at);
        if (t !== null && t <= nowMs)
            chosen = point;
    }
    const point = chosen ?? station.levels[0];
    return { level: point.level, at: point.at };
}
export function peakCwcForecast(station) {
    let best = null;
    for (const point of station.levels) {
        if (!best || point.level > best.level)
            best = point;
    }
    return best ? { level: best.level, at: best.at } : null;
}
export function distanceKm(latA, lngA, latB, lngB) {
    return Math.round(distanceMetres(latA, lngA, latB, lngB) / 1000);
}
export function distanceMetres(latA, lngA, latB, lngB) {
    const rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(latB - latA);
    const dLng = rad(lngB - lngA);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(latA)) * Math.cos(rad(latB)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
export function nearestCwcStations(stations, lat, lng, limit) {
    return [...stations]
        .filter((station) => station.inundationGeoJsonUrl)
        .sort((a, b) => distanceMetres(lat, lng, a.lat, a.lng) -
        distanceMetres(lat, lng, b.lat, b.lng))
        .slice(0, limit);
}
export function assessCwcStation(station, now = new Date()) {
    const current = currentCwcLevel(station, now);
    const peak = peakCwcForecast(station);
    return {
        station,
        currentLevel: current?.level ?? null,
        currentAt: current?.at ?? null,
        currentStatus: classifyCwcLevel(current?.level ?? null, station.warningLevel, station.dangerLevel),
        peakLevel: peak?.level ?? null,
        peakAt: peak?.at ?? null,
        peakStatus: classifyCwcLevel(peak?.level ?? null, station.warningLevel, station.dangerLevel),
        trend: current && peak ? Math.round((peak.level - current.level) * 100) / 100 : null,
        distanceToHubballiKm: distanceKm(HUBBALLI_CENTRE.lat, HUBBALLI_CENTRE.lng, station.lat, station.lng),
    };
}
export function loadCachedCwc() {
    try {
        const raw = localStorage.getItem(CWC_CACHE_KEY);
        if (!raw)
            return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.stations) || typeof parsed.fetchedAt !== 'string') {
            return null;
        }
        return parsed;
    }
    catch {
        return null;
    }
}
export function saveCachedCwc(stations, fetchedAt) {
    try {
        localStorage.setItem(CWC_CACHE_KEY, JSON.stringify({ fetchedAt, stations }));
    }
    catch {
        // Storage full/blocked — live data still works without the cache.
    }
}
export function isCwcCacheFresh(fetchedAt, now = new Date()) {
    if (!fetchedAt)
        return false;
    const t = new Date(fetchedAt).getTime();
    return Number.isFinite(t) && now.getTime() - t < CWC_CACHE_TTL_MS;
}
/**
 * Fetches the official CWC flood-forecast feed from inf.cwc.gov.in.
 * The endpoint is a cookie-less GET whose CORS policy allows cross-origin
 * reads (verified against the live portal), so no proxy is required.
 */
export async function fetchCwcStations(externalSignal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CWC_FETCH_TIMEOUT_MS);
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
        if (externalSignal.aborted)
            controller.abort();
        else
            externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    try {
        const res = await fetch(CWC_API_URL, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
        });
        if (!res.ok)
            throw new Error(`CWC feed returned HTTP ${res.status}`);
        const json = await res.json();
        const stations = normalizeCwcPayload(json);
        if (!stations || stations.length === 0) {
            throw new Error('CWC feed returned no usable station data');
        }
        return stations;
    }
    finally {
        clearTimeout(timer);
        if (externalSignal)
            externalSignal.removeEventListener('abort', onExternalAbort);
    }
}
