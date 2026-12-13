import { findNearestNode, haversineMetres, HUBBALLI_GRAPH } from './graph';
import { reconstructPath, runDijkstra } from './dijkstra';
import { buildWeightedAdjacency } from './weights';
function estimateTravelMinutes(weightedCostMetres, mode) {
    // Walking ~4.5 km/h (75 m/min), Driving in flood conditions ~24 km/h (400 m/min)
    const speedMetresPerMin = mode === 'walk' ? 75 : 400;
    return Math.max(1, Math.round(weightedCostMetres / speedMetresPerMin));
}
/**
 * Core hazard-aware shelter routing pipeline (Spec Section 7):
 * 1. Snap user location to nearest node.
 * 2. Filter edges by travel mode (vehicles obey one-way; pedestrians do not).
 * 3. Apply confirmed hazard multipliers / removals.
 * 4. Run Dijkstra once from user node.
 * 5. Filter open shelters with sufficient free beds for `groupSize`.
 * 6. Return cheapest reachable shelter (`primary`) + next best (`backup`).
 * 7. If none reachable, return clear reason and never draw an unsafe route.
 */
export function findBestSafeShelters({ userLat, userLng, mode, groupSize, shelters, hazards, floodRiskEdges, graph = HUBBALLI_GRAPH, }) {
    const safeGroupSize = Math.max(1, Math.floor(groupSize || 1));
    const snappedStartNode = findNearestNode(userLat, userLng, graph);
    if (haversineMetres(userLat, userLng, snappedStartNode.lat, snappedStartNode.lng) > 2500) {
        return {
            primary: null,
            backup: null,
            snappedStartNode,
            reasonIfNone: 'outside_coverage',
            unreachableSheltersCount: 0,
            eligibleSheltersCount: 0,
        };
    }
    const adjacency = buildWeightedAdjacency(graph, hazards, mode, floodRiskEdges);
    const tree = runDijkstra(snappedStartNode.id, adjacency);
    const eligibleShelters = shelters.filter((shelter) => {
        const freeBeds = shelter.beds_total - shelter.beds_used;
        return shelter.is_open && freeBeds >= safeGroupSize;
    });
    if (eligibleShelters.length === 0) {
        return {
            primary: null,
            backup: null,
            snappedStartNode,
            reasonIfNone: 'all_shelters_full_or_closed',
            unreachableSheltersCount: 0,
            eligibleSheltersCount: 0,
        };
    }
    const candidates = [];
    let unreachableCount = 0;
    for (const shelter of eligibleShelters) {
        const path = reconstructPath(tree, shelter.node_id);
        if (!path) {
            unreachableCount++;
            continue;
        }
        candidates.push({
            shelter,
            nodePath: path.nodePath,
            edgePath: path.edgePath,
            totalMetres: path.totalMetres,
            weightedCost: path.weightedCost,
            estimatedMinutes: estimateTravelMinutes(path.weightedCost, mode),
            hasPenalizedEdges: path.penalizedEdgeIds.length > 0,
            penalizedEdgeIds: path.penalizedEdgeIds,
        });
    }
    candidates.sort((a, b) => a.weightedCost - b.weightedCost);
    if (candidates.length === 0) {
        return {
            primary: null,
            backup: null,
            snappedStartNode,
            reasonIfNone: 'all_routes_blocked',
            unreachableSheltersCount: unreachableCount,
            eligibleSheltersCount: eligibleShelters.length,
        };
    }
    return {
        primary: candidates[0] ?? null,
        backup: candidates[1] ?? null,
        snappedStartNode,
        unreachableSheltersCount: unreachableCount,
        eligibleSheltersCount: eligibleShelters.length,
    };
}
