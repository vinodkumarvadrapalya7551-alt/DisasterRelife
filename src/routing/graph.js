import rawGraph from '../seed/graph.json';
export const HUBBALLI_GRAPH = rawGraph;
export function buildNodeMap(graph = HUBBALLI_GRAPH) {
    const map = new Map();
    for (const node of graph.nodes) {
        map.set(node.id, node);
    }
    return map;
}
export function buildEdgeMap(graph = HUBBALLI_GRAPH) {
    const map = new Map();
    for (const edge of graph.edges) {
        map.set(edge.id, edge);
    }
    return map;
}
export function haversineMetres(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
            Math.cos(toRad(lat2)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}
export function findNearestNode(lat, lng, graph = HUBBALLI_GRAPH) {
    if (graph.nodes.length === 0) {
        throw new Error('Road graph has no nodes');
    }
    let best = graph.nodes[0];
    let bestDist = Infinity;
    for (const node of graph.nodes) {
        const d = haversineMetres(lat, lng, node.lat, node.lng);
        if (d < bestDist) {
            bestDist = d;
            best = node;
        }
    }
    return best;
}
/**
 * Finds the nearest road edge to a given coordinate using planar-projected point-to-segment distance.
 */
export function findNearestEdge(lat, lng, graph = HUBBALLI_GRAPH) {
    const nodeMap = buildNodeMap(graph);
    let bestEdge = null;
    let bestDist = Infinity;
    const cosLat = Math.cos((lat * Math.PI) / 180);
    const toXY = (la, ln) => ({
        x: ln * 111320 * cosLat,
        y: la * 110540,
    });
    const p = toXY(lat, lng);
    for (const edge of graph.edges) {
        const aNode = nodeMap.get(edge.from);
        const bNode = nodeMap.get(edge.to);
        if (!aNode || !bNode)
            continue;
        const a = toXY(aNode.lat, aNode.lng);
        const b = toXY(bNode.lat, bNode.lng);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        let t = 0;
        if (lenSq > 0) {
            t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
        }
        const projX = a.x + t * dx;
        const projY = a.y + t * dy;
        const dist = Math.hypot(p.x - projX, p.y - projY);
        if (dist < bestDist) {
            bestDist = dist;
            bestEdge = edge;
        }
    }
    return bestEdge ? { edge: bestEdge, distanceMetres: bestDist } : null;
}
