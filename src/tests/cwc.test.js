import { describe, expect, it } from 'vitest';
import { assessCwcStation, classifyCwcLevel, currentCwcLevel, distanceKm, distanceMetres, HUBBALLI_CENTRE, isCwcCacheFresh, loadCachedCwc, nearestCwcStations, normalizeCwcPayload, saveCachedCwc, } from '../data/cwc';
const SAMPLE_PAYLOAD = {
    success: true,
    message: 'Data fetched successfully',
    cwcData: [
        {
            name: 'Bhadrachalam',
            basinName: 'GODAVARI BASIN',
            suBasinName: 'Sub_Basin_GODAVARI',
            state: 'TELANGANA',
            latitude: 17.66944,
            longitude: 80.87389,
            normalLevel: 45.72,
            WarningLevel: 45.72,
            DangerLevel: 48.77,
            agency: 'cwc',
            stationType: 'Level Forecast Station',
            levels: [
                {
                    date: '2026-12-12 06:00:00',
                    forecast_level: 33.62,
                    geojson: 'https://aff.india-water.gov.in/maps_geo/Bhadrachalam_36.85.geojson',
                    depth_map: 'https://aff.india-water.gov.in/maps_geo/Bhadrachalam_36.85.tif',
                    Places_Likely_at_risk: 'https://aff.india-water.gov.in/maps_geo/Bhadrachalam.txt',
                },
                { date: '2026-12-12 09:00:00', forecast_level: 34.1 },
                { date: '2026-12-12 12:00:00', forecast_level: 49.2 },
            ],
        },
        {
            name: 'Broken Station',
            latitude: 'not-a-number',
            longitude: 80,
            levels: [],
        },
    ],
};
function firstStation() {
    const stations = normalizeCwcPayload(SAMPLE_PAYLOAD);
    expect(stations).not.toBeNull();
    return stations[0];
}
describe('normalizeCwcPayload', () => {
    it('maps upstream fields and drops stations without coordinates', () => {
        const stations = normalizeCwcPayload(SAMPLE_PAYLOAD);
        expect(stations).toHaveLength(1);
        const s = stations[0];
        expect(s.name).toBe('Bhadrachalam');
        expect(s.warningLevel).toBe(45.72);
        expect(s.dangerLevel).toBe(48.77);
        expect(s.levels).toHaveLength(3);
        expect(s.inundationGeoJsonUrl).toContain('Bhadrachalam_36.85.geojson');
        expect(s.placesAtRiskUrl).toContain('Bhadrachalam.txt');
    });
    it('rejects malformed payloads', () => {
        expect(normalizeCwcPayload(null)).toBeNull();
        expect(normalizeCwcPayload({ success: false })).toBeNull();
        expect(normalizeCwcPayload({ cwcData: 'nope' })).toBeNull();
    });
});
describe('classifyCwcLevel', () => {
    it('classifies against warning and danger thresholds', () => {
        expect(classifyCwcLevel(40, 45.72, 48.77)).toBe('normal');
        expect(classifyCwcLevel(45.72, 45.72, 48.77)).toBe('warning');
        expect(classifyCwcLevel(50, 45.72, 48.77)).toBe('danger');
        expect(classifyCwcLevel(null, 45.72, 48.77)).toBe('unknown');
        expect(classifyCwcLevel(50, null, 48.77)).toBe('unknown');
    });
});
describe('currentCwcLevel / assessCwcStation', () => {
    it('picks the latest forecast point at or before now', () => {
        const s = firstStation();
        expect(currentCwcLevel(s, new Date('2026-12-12T10:00:00'))?.level).toBe(34.1);
        expect(currentCwcLevel(s, new Date('2026-12-12T05:00:00'))?.level).toBe(33.62);
    });
    it('reports a peak above danger within the forecast window', () => {
        const s = firstStation();
        const a = assessCwcStation(s, new Date('2026-12-12T10:00:00'));
        expect(a.currentStatus).toBe('normal');
        expect(a.peakLevel).toBe(49.2);
        expect(a.peakStatus).toBe('danger');
        expect(a.distanceToHubballiKm).toBeGreaterThan(600);
    });
});
describe('distanceKm', () => {
    it('computes Hubballi to Bhadrachalam within tolerance', () => {
        const d = distanceKm(HUBBALLI_CENTRE.lat, HUBBALLI_CENTRE.lng, 17.66944, 80.87389);
        expect(d).toBeGreaterThan(640);
        expect(d).toBeLessThan(690);
    });
    it('orders flood extents by the selected location, not the Hubballi centre', () => {
        const nearHubballi = firstStation();
        const nearBhadrachalam = {
            ...nearHubballi,
            id: 'near-bhadrachalam',
            lat: 17.7,
            lng: 80.9,
        };
        const nearMumbai = {
            ...nearHubballi,
            id: 'near-mumbai',
            lat: 19.076,
            lng: 72.8777,
        };
        expect(nearestCwcStations([nearHubballi, nearBhadrachalam, nearMumbai], 19.08, 72.88, 2).map((s) => s.id))
            .toEqual(['near-mumbai', nearHubballi.id]);
        expect(distanceMetres(19.08, 72.88, nearMumbai.lat, nearMumbai.lng)).toBeLessThan(1000);
    });
});
describe('cache helpers', () => {
    it('round-trips through localStorage and checks freshness', () => {
        const store = new Map();
        globalThis.localStorage = {
            getItem: (k) => store.get(k) ?? null,
            setItem: (k, v) => void store.set(k, v),
            removeItem: (k) => void store.delete(k),
        };
        const s = firstStation();
        saveCachedCwc([s], '2026-12-12T06:00:00.000Z');
        expect(loadCachedCwc()?.stations[0].name).toBe('Bhadrachalam');
        expect(isCwcCacheFresh('2026-12-12T06:00:00.000Z', new Date('2026-12-12T06:10:00.000Z'))).toBe(true);
        expect(isCwcCacheFresh('2026-12-12T06:00:00.000Z', new Date('2026-12-12T07:00:00.000Z'))).toBe(false);
        expect(isCwcCacheFresh(null)).toBe(false);
    });
});
