import { HUBBALLI_GRAPH } from './graph';
function isRecord(value) {
    return typeof value === 'object' && value !== null;
}
function parsePosition(value) {
    if (!Array.isArray(value) || value.length < 2)
        return null;
    const [lng, lat] = value;
    return typeof lng === 'number' && Number.isFinite(lng) &&
        typeof lat === 'number' && Number.isFinite(lat)
        ? [lng, lat]
        : null;
}
function parseRing(value) {
    if (!Array.isArray(value))
        return null;
    const positions = [];
    for (const rawPosition of value) {
        const position = parsePosition(rawPosition);
        if (!position)
            return null;
        positions.push(position);
    }
    return positions.length >= 4 ? positions : null;
}
function parsePolygon(value) {
    if (!Array.isArray(value) || value.length === 0)
        return null;
    const rings = [];
    for (const rawRing of value) {
        const ring = parseRing(rawRing);
        if (!ring)
            return null;
        rings.push(ring);
    }
    return rings;
}
function polygonsFromGeometry(value) {
    if (!isRecord(value) || !Array.isArray(value.coordinates))
        return [];
    if (value.type === 'Polygon') {
        const polygon = parsePolygon(value.coordinates);
        return polygon ? [polygon] : [];
    }
    if (value.type === 'MultiPolygon') {
        return value.coordinates
            .map(parsePolygon)
            .filter((polygon) => polygon !== null);
    }
    return [];
}
function getPolygons(data) {
    if (!isRecord(data))
        return [];
    if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
        return data.features.flatMap((feature) => isRecord(feature) ? polygonsFromGeometry(feature.geometry) : []);
    }
    if (data.type === 'Feature')
        return polygonsFromGeometry(data.geometry);
    return polygonsFromGeometry(data);
}
function pointOnSegment(point, start, end) {
    const cross = (point[1] - start[1]) * (end[0] - start[0]) -
        (point[0] - start[0]) * (end[1] - start[1]);
    if (Math.abs(cross) > 1e-10)
        return false;
    return (point[0] >= Math.min(start[0], end[0]) - 1e-10 &&
        point[0] <= Math.max(start[0], end[0]) + 1e-10 &&
        point[1] >= Math.min(start[1], end[1]) - 1e-10 &&
        point[1] <= Math.max(start[1], end[1]) + 1e-10);
}
function pointInRing(point, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i++) {
        const current = ring[i];
        const previous = ring[j];
        if (pointOnSegment(point, previous, current))
            return true;
        const crosses = (current[1] > point[1]) !== (previous[1] > point[1]) &&
            point[0] <
                ((previous[0] - current[0]) * (point[1] - current[1])) /
                    (previous[1] - current[1]) +
                    current[0];
        if (crosses)
            inside = !inside;
    }
    return inside;
}
function pointInPolygon(point, polygon) {
    return pointInRing(point, polygon[0]) && !polygon.slice(1).some((ring) => pointInRing(point, ring));
}
function segmentsIntersect(a, b, c, d) {
    const orientation = (p, q, r) => (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);
    if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
        ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
        return true;
    }
    return ((Math.abs(o1) <= 1e-10 && pointOnSegment(c, a, b)) ||
        (Math.abs(o2) <= 1e-10 && pointOnSegment(d, a, b)) ||
        (Math.abs(o3) <= 1e-10 && pointOnSegment(a, c, d)) ||
        (Math.abs(o4) <= 1e-10 && pointOnSegment(b, c, d)));
}
function edgeIntersectsPolygon(edge, graph, polygon) {
    const from = graph.nodes.find((node) => node.id === edge.from);
    const to = graph.nodes.find((node) => node.id === edge.to);
    if (!from || !to)
        return false;
    const start = [from.lng, from.lat];
    const end = [to.lng, to.lat];
    if (pointInPolygon(start, polygon) || pointInPolygon(end, polygon))
        return true;
    return polygon.some((ring) => {
        for (let i = 1; i < ring.length; i++) {
            if (segmentsIntersect(start, end, ring[i - 1], ring[i]))
                return true;
        }
        return false;
    });
}
export function getFloodRiskEdges(data, status, graph = HUBBALLI_GRAPH) {
    const polygons = getPolygons(data);
    if (status !== 'danger' && status !== 'warning') {
        return { dangerEdgeIds: [], warningEdgeIds: [] };
    }
    const affected = graph.edges
        .filter((edge) => polygons.some((polygon) => edgeIntersectsPolygon(edge, graph, polygon)))
        .map((edge) => edge.id);
    return status === 'danger'
        ? { dangerEdgeIds: affected, warningEdgeIds: [] }
        : { dangerEdgeIds: [], warningEdgeIds: affected };
}
