import type { DirectedEdge } from './weights'

export interface DijkstraTree {
  startNodeId: string
  distances: Map<string, number>
  metres: Map<string, number>
  prevNode: Map<string, string>
  prevEdge: Map<string, DirectedEdge>
}

export interface ReconstructedPath {
  nodePath: string[]
  edgePath: string[]
  totalMetres: number
  weightedCost: number
  penalizedEdgeIds: string[]
}

/**
 * Runs Dijkstra's shortest-path algorithm once from `startNodeId`
 * across the weighted directed adjacency graph.
 */
export function runDijkstra(
  startNodeId: string,
  adjacency: Map<string, DirectedEdge[]>
): DijkstraTree {
  const distances = new Map<string, number>()
  const metres = new Map<string, number>()
  const prevNode = new Map<string, string>()
  const prevEdge = new Map<string, DirectedEdge>()
  const visited = new Set<string>()

  // Min-heap priority queue implemented inline for zero external dependencies
  const heap: Array<{ nodeId: string; dist: number }> = []
  const push = (item: { nodeId: string; dist: number }) => {
    heap.push(item)
    let i = heap.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent].dist <= heap[i].dist) break
      ;[heap[parent], heap[i]] = [heap[i], heap[parent]]
      i = parent
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()
    if (heap.length > 0 && last) {
      heap[0] = last
      let i = 0
      const len = heap.length
      while (true) {
        const left = i * 2 + 1
        const right = i * 2 + 2
        let smallest = i
        if (left < len && heap[left].dist < heap[smallest].dist) smallest = left
        if (right < len && heap[right].dist < heap[smallest].dist) smallest = right
        if (smallest === i) break
        ;[heap[i], heap[smallest]] = [heap[smallest], heap[i]]
        i = smallest
      }
    }
    return top
  }

  distances.set(startNodeId, 0)
  metres.set(startNodeId, 0)
  push({ nodeId: startNodeId, dist: 0 })

  while (heap.length > 0) {
    const current = pop()
    if (!current) break
    const { nodeId, dist } = current

    if (visited.has(nodeId)) continue
    visited.add(nodeId)

    const knownDist = distances.get(nodeId)
    if (knownDist === undefined || dist > knownDist) continue

    const neighbors = adjacency.get(nodeId) ?? []
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue
      const alt = dist + edge.cost
      const existing = distances.get(edge.to)
      if (existing === undefined || alt < existing) {
        distances.set(edge.to, alt)
        metres.set(edge.to, (metres.get(nodeId) ?? 0) + edge.metres)
        prevNode.set(edge.to, nodeId)
        prevEdge.set(edge.to, edge)
        push({ nodeId: edge.to, dist: alt })
      }
    }
  }

  return { startNodeId, distances, metres, prevNode, prevEdge }
}

export function reconstructPath(
  tree: DijkstraTree,
  targetNodeId: string
): ReconstructedPath | null {
  const weightedCost = tree.distances.get(targetNodeId)
  if (weightedCost === undefined || !Number.isFinite(weightedCost)) {
    return null
  }

  const nodePath: string[] = []
  const edgePath: string[] = []
  const penalizedEdgeIds: string[] = []

  let curr: string | undefined = targetNodeId
  while (curr !== undefined) {
    nodePath.push(curr)
    if (curr === tree.startNodeId) break
    const edge = tree.prevEdge.get(curr)
    if (!edge) return null
    edgePath.push(edge.edgeId)
    if (edge.multiplier > 1) {
      penalizedEdgeIds.push(edge.edgeId)
    }
    curr = tree.prevNode.get(curr)
  }

  if (nodePath[nodePath.length - 1] !== tree.startNodeId) {
    return null
  }

  nodePath.reverse()
  edgePath.reverse()
  penalizedEdgeIds.reverse()

  return {
    nodePath,
    edgePath,
    totalMetres: tree.metres.get(targetNodeId) ?? 0,
    weightedCost,
    penalizedEdgeIds,
  }
}
