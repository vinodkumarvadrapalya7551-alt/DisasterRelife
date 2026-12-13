import { describe, expect, it } from 'vitest';
import { HUBBALLI_GRAPH, findNearestNode } from '../routing/graph';
import { findBestSafeShelters } from '../routing/findShelter';
import { getFloodRiskEdges } from '../routing/floodRisk';
import { getEdgeHazardMultiplier } from '../routing/weights';
const baseShelters = [
    {
        id: 's-kims',
        name: 'KIMS Community Hall',
        node_id: 'n_kims',
        lat: 15.3602,
        lng: 75.1322,
        beds_total: 80,
        beds_used: 76, // 4 free beds
        food_packets: 150,
        medical_kits: 40,
        is_open: true,
        updated_at: '2026-12-12T07:00:00Z',
    },
    {
        id: 's-nehru',
        name: 'Nehru Stadium Relief Center',
        node_id: 'n_nehru',
        lat: 15.3558,
        lng: 75.1368,
        beds_total: 120,
        beds_used: 85, // 35 free beds
        food_packets: 300,
        medical_kits: 60,
        is_open: true,
        updated_at: '2026-12-12T07:00:00Z',
    },
    {
        id: 's-kle',
        name: 'KLE Tech Indoor Sports Complex',
        node_id: 'n_kle',
        lat: 15.3692,
        lng: 75.1213,
        beds_total: 150,
        beds_used: 42, // 108 free beds
        food_packets: 420,
        medical_kits: 55,
        is_open: true,
        updated_at: '2026-12-12T07:00:00Z',
    },
    {
        id: 's-keshwapur',
        name: 'Keshwapur Town Hall Shelter',
        node_id: 'n_keshwapur',
        lat: 15.3595,
        lng: 75.151,
        beds_total: 90,
        beds_used: 90, // Full (0 free)
        food_packets: 100,
        medical_kits: 20,
        is_open: true,
        updated_at: '2026-12-12T07:00:00Z',
    },
    {
        id: 's-railway',
        name: 'Railway Junction Relief Camp',
        node_id: 'n_railway',
        lat: 15.3459,
        lng: 75.1489,
        beds_total: 100,
        beds_used: 54, // 46 free beds
        food_packets: 210,
        medical_kits: 35,
        is_open: true,
        updated_at: '2026-12-12T07:00:00Z',
    },
];
function makeHazard(overrides) {
    return {
        id: overrides.id ?? 'h-test',
        category: overrides.category ?? 'waterlogging',
        severity: overrides.severity ?? 'high',
        status: overrides.status ?? 'confirmed',
        edge_id: overrides.edge_id ?? null,
        lat: overrides.lat ?? 15.355,
        lng: overrides.lng ?? 75.135,
        note: overrides.note ?? null,
        reported_by: null,
        created_at: '2026-12-12T07:10:00Z',
    };
}
describe('Hubballi road graph integrity', () => {
    it('contains 30 to 40 nodes over central Hubballi and includes bridges', () => {
        expect(HUBBALLI_GRAPH.nodes.length).toBeGreaterThanOrEqual(30);
        expect(HUBBALLI_GRAPH.nodes.length).toBeLessThanOrEqual(40);
        const bridges = HUBBALLI_GRAPH.edges.filter((e) => e.isBridge);
        expect(bridges.length).toBeGreaterThanOrEqual(1);
    });
    it('snaps coordinates to nearest Hubballi junction', () => {
        const node = findNearestNode(15.3526, 75.1378);
        expect(node.id).toBe('n_chennamma');
    });
});
describe('Hazard weight multipliers', () => {
    it('removes edges for confirmed high severity, blocked_bridge, or power_line', () => {
        expect(getEdgeHazardMultiplier('e1', [makeHazard({ edge_id: 'e1', severity: 'high' })])).toBe(Infinity);
        expect(getEdgeHazardMultiplier('e1', [
            makeHazard({ edge_id: 'e1', category: 'blocked_bridge', severity: 'low' }),
        ])).toBe(Infinity);
        expect(getEdgeHazardMultiplier('e1', [
            makeHazard({ edge_id: 'e1', category: 'power_line', severity: 'medium' }),
        ])).toBe(Infinity);
    });
    it('applies 3x for medium, 1.3x for low, and 1x for pending/rejected/cleared', () => {
        expect(getEdgeHazardMultiplier('e1', [makeHazard({ edge_id: 'e1', severity: 'medium' })])).toBe(3);
        expect(getEdgeHazardMultiplier('e1', [makeHazard({ edge_id: 'e1', severity: 'low' })])).toBe(1.3);
        expect(getEdgeHazardMultiplier('e1', [
            makeHazard({ edge_id: 'e1', severity: 'high', status: 'pending' }),
            makeHazard({ edge_id: 'e1', severity: 'high', status: 'rejected' }),
            makeHazard({ edge_id: 'e1', severity: 'high', status: 'cleared' }),
        ])).toBe(1);
    });
});
describe('CWC forecast flood zones', () => {
    const graph = {
        nodes: [
            { id: 'a', lat: 15, lng: 75 },
            { id: 'b', lat: 15, lng: 75.01 },
            { id: 'c', lat: 15.01, lng: 75.005 },
        ],
        edges: [
            { id: 'e-direct', from: 'a', to: 'b', metres: 1000, walk: true, drive: true, oneWay: false },
            { id: 'e-ac', from: 'a', to: 'c', metres: 700, walk: true, drive: true, oneWay: false },
            { id: 'e-cb', from: 'c', to: 'b', metres: 700, walk: true, drive: true, oneWay: false },
        ],
    };
    const dangerZone = {
        type: 'Feature',
        properties: {},
        geometry: {
            type: 'Polygon',
            coordinates: [[
                    [75.004, 14.9998],
                    [75.006, 14.9998],
                    [75.006, 15.0002],
                    [75.004, 15.0002],
                    [75.004, 14.9998],
                ]],
        },
    };
    it('blocks mapped roads crossing a danger zone and routes around it', () => {
        const floodRiskEdges = getFloodRiskEdges(dangerZone, 'danger', graph);
        expect(floodRiskEdges.dangerEdgeIds).toEqual(['e-direct']);
        const result = findBestSafeShelters({
            userLat: 15,
            userLng: 75,
            mode: 'walk',
            groupSize: 1,
            shelters: [{ ...baseShelters[0], node_id: 'b' }],
            hazards: [],
            floodRiskEdges,
            graph,
        });
        expect(result.primary?.edgePath).toEqual(['e-ac', 'e-cb']);
    });
    it('penalizes roads crossing a warning zone and ignores normal extents', () => {
        const warningRiskEdges = getFloodRiskEdges(dangerZone, 'warning', graph);
        expect(getEdgeHazardMultiplier('e-direct', [], warningRiskEdges)).toBe(3);
        expect(getFloodRiskEdges(dangerZone, 'normal', graph)).toEqual({
            dangerEdgeIds: [],
            warningEdgeIds: [],
        });
    });
});
describe('Spec unseen test scenarios', () => {
    it('does not route users outside the Hubballi road graph coverage', () => {
        const result = findBestSafeShelters({
            userLat: 19.076,
            userLng: 72.8777,
            mode: 'walk',
            groupSize: 1,
            shelters: baseShelters,
            hazards: [],
        });
        expect(result.primary).toBeNull();
        expect(result.backup).toBeNull();
        expect(result.reasonIfNone).toBe('outside_coverage');
    });
    it('Case 1: Every route is blocked -> returns no safe route', () => {
        // Isolate n_tolankere_w by blocking all 3 incident edges
        const hazards = [
            makeHazard({ id: 'h1', edge_id: 'e_shirur_tolankere_w', severity: 'high' }),
            makeHazard({ id: 'h2', edge_id: 'e_vidya_tolankere_w', severity: 'high' }),
            makeHazard({
                id: 'h3',
                edge_id: 'e_bridge_tolankere',
                category: 'blocked_bridge',
                severity: 'high',
            }),
        ];
        const result = findBestSafeShelters({
            userLat: 15.362,
            userLng: 75.1235,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards,
        });
        expect(result.snappedStartNode.id).toBe('n_tolankere_w');
        expect(result.primary).toBeNull();
        expect(result.backup).toBeNull();
        expect(result.reasonIfNone).toBe('all_routes_blocked');
    });
    it('Case 2: All shelters are full or closed -> returns no safe route', () => {
        const fullOrClosed = baseShelters.map((s, idx) => ({
            ...s,
            beds_used: idx % 2 === 0 ? s.beds_total : s.beds_used,
            is_open: idx % 2 === 0 ? true : false,
        }));
        const result = findBestSafeShelters({
            userLat: 15.3526,
            userLng: 75.1378,
            mode: 'walk',
            groupSize: 1,
            shelters: fullOrClosed,
            hazards: [],
        });
        expect(result.primary).toBeNull();
        expect(result.reasonIfNone).toBe('all_shelters_full_or_closed');
    });
    it('Case 3: Group of six skips nearest shelter that only has four beds', () => {
        // User at Tolankere East (15.3616, 75.1282):
        // Nearest shelter is KIMS (460m away, only 4 free beds).
        // Group of 6 must skip KIMS and route to Nehru Stadium (35 free beds).
        const smallGroup = findBestSafeShelters({
            userLat: 15.3616,
            userLng: 75.1282,
            mode: 'walk',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [],
        });
        expect(smallGroup.primary?.shelter.id).toBe('s-kims');
        const largeGroup = findBestSafeShelters({
            userLat: 15.3616,
            userLng: 75.1282,
            mode: 'walk',
            groupSize: 6,
            shelters: baseShelters,
            hazards: [],
        });
        expect(largeGroup.primary?.shelter.id).toBe('s-nehru');
        expect(largeGroup.primary?.shelter.id).not.toBe('s-kims');
    });
    it('Case 4: Confirmed hazard reroutes; clearing hazard restores shorter route', () => {
        // User at Deshpande Nagar (15.3584, 75.1362):
        // Direct edge to Nehru Stadium is e_deshpande_nehru (310m).
        const initial = findBestSafeShelters({
            userLat: 15.3584,
            userLng: 75.1362,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [],
        });
        expect(initial.primary?.shelter.id).toBe('s-nehru');
        expect(initial.primary?.edgePath).toEqual(['e_deshpande_nehru']);
        // Confirm high severity hazard on e_deshpande_nehru -> reroutes via KIMS/Court or Club/etc.
        const blockedHazard = makeHazard({
            id: 'h-block-nehru',
            edge_id: 'e_deshpande_nehru',
            severity: 'high',
            status: 'confirmed',
        });
        const rerouted = findBestSafeShelters({
            userLat: 15.3584,
            userLng: 75.1362,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [blockedHazard],
        });
        expect(rerouted.primary).not.toBeNull();
        expect(rerouted.primary?.edgePath).not.toContain('e_deshpande_nehru');
        expect(rerouted.primary.weightedCost).toBeGreaterThan(initial.primary.weightedCost);
        // Clear hazard -> shorter direct route returns
        const cleared = findBestSafeShelters({
            userLat: 15.3584,
            userLng: 75.1362,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [{ ...blockedHazard, status: 'cleared' }],
        });
        expect(cleared.primary?.edgePath).toEqual(['e_deshpande_nehru']);
        expect(cleared.primary?.weightedCost).toBe(initial.primary?.weightedCost);
    });
    it('Case 5: A pending report must not change the route', () => {
        const baseline = findBestSafeShelters({
            userLat: 15.3584,
            userLng: 75.1362,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [],
        });
        const withPending = findBestSafeShelters({
            userLat: 15.3584,
            userLng: 75.1362,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [
                makeHazard({
                    edge_id: 'e_deshpande_nehru',
                    severity: 'high',
                    status: 'pending',
                }),
            ],
        });
        expect(withPending.primary?.edgePath).toEqual(baseline.primary?.edgePath);
        expect(withPending.primary?.weightedCost).toBe(baseline.primary?.weightedCost);
    });
    it('Case 6: Walking and driving give different routes on a one-way road', () => {
        // Start at Lamington Road (n_lamington) heading to Nehru Stadium (only open eligible nearby shelter):
        // One-way loop: n_chennamma -> n_lamington -> n_club_rd -> n_nehru
        // Note: e_chennamma_lamington_1way goes chennamma -> lamington (oneWay: true)
        // Driving from Lamington CANNOT reverse on e_chennamma_lamington_1way, must go via Club Rd (560 + 630 = 1190m).
        // Walking from Lamington CAN reverse on e_chennamma_lamington_1way -> n_chennamma -> n_nehru (440 + 370 = 810m).
        const onlyNehru = baseShelters.filter((s) => s.id === 's-nehru');
        const walkResult = findBestSafeShelters({
            userLat: 15.3504,
            userLng: 75.1412,
            mode: 'walk',
            groupSize: 1,
            shelters: onlyNehru,
            hazards: [],
        });
        const driveResult = findBestSafeShelters({
            userLat: 15.3504,
            userLng: 75.1412,
            mode: 'drive',
            groupSize: 1,
            shelters: onlyNehru,
            hazards: [],
        });
        expect(walkResult.snappedStartNode.id).toBe('n_lamington');
        expect(driveResult.snappedStartNode.id).toBe('n_lamington');
        expect(walkResult.primary?.edgePath).toEqual([
            'e_chennamma_lamington_1way',
            'e_nehru_chennamma_1way',
        ]);
        expect(driveResult.primary?.edgePath).toEqual([
            'e_lamington_cbt',
            'e_chennamma_cbt',
            'e_nehru_chennamma_1way',
        ]);
        expect(walkResult.primary.totalMetres).toBeLessThan(driveResult.primary.totalMetres);
    });
    it('Skips full shelters (Keshwapur is 90/90 full) and returns primary + backup', () => {
        // From Bhavani Nagar (15.3642, 75.1462), Keshwapur is closest (730m) but full,
        // so it must skip Keshwapur and route to Nehru Stadium or Railway Junction.
        const result = findBestSafeShelters({
            userLat: 15.3642,
            userLng: 75.1462,
            mode: 'drive',
            groupSize: 2,
            shelters: baseShelters,
            hazards: [],
        });
        expect(result.primary).not.toBeNull();
        expect(result.primary?.shelter.id).not.toBe('s-keshwapur');
        expect(result.backup).not.toBeNull();
        expect(result.backup?.shelter.id).not.toBe('s-keshwapur');
    });
});
