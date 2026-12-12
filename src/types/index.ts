export type TravelMode = 'walk' | 'drive'

export type HazardCategory =
  | 'waterlogging'
  | 'blocked_bridge'
  | 'power_line'
  | 'other'

export type HazardSeverity = 'low' | 'medium' | 'high'

export type HazardStatus = 'pending' | 'confirmed' | 'rejected' | 'cleared'

export type StaffRole = 'verifier' | 'shelter_admin'

export interface GraphNode {
  id: string
  lat: number
  lng: number
  label?: string
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  metres: number
  walk: boolean
  drive: boolean
  oneWay: boolean
  name?: string
  isBridge?: boolean
}

export interface RoadGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface Shelter {
  id: string
  name: string
  node_id: string
  lat: number
  lng: number
  beds_total: number
  beds_used: number
  food_packets: number
  medical_kits: number
  is_open: boolean
  updated_at: string
}

export interface Hazard {
  id: string
  category: HazardCategory
  severity: HazardSeverity
  status: HazardStatus
  edge_id: string | null
  lat: number
  lng: number
  note: string | null
  reported_by: string | null
  created_at: string
}

export interface EmergencyContact {
  id: number
  name: string
  phone: string
}

export interface StaffProfile {
  id: string
  role: StaffRole
  shelter_id: string | null
}

export interface AuditLogEntry {
  id: number
  actor: string | null
  action: string
  target: string | null
  at: string
}

export interface OutboxReport {
  id: string
  category: HazardCategory
  severity: HazardSeverity
  edge_id: string | null
  lat: number
  lng: number
  note: string | null
  created_at: string
  sync_status: 'queued' | 'syncing' | 'failed'
  error_message?: string
}

export interface RouteResult {
  shelter: Shelter
  nodePath: string[]
  edgePath: string[]
  totalMetres: number
  weightedCost: number
  estimatedMinutes: number
  hasPenalizedEdges: boolean
  penalizedEdgeIds: string[]
}

export interface SafeShelterSearchResult {
  primary: RouteResult | null
  backup: RouteResult | null
  snappedStartNode: GraphNode
  reasonIfNone?: 'all_shelters_full_or_closed' | 'all_routes_blocked'
  unreachableSheltersCount: number
  eligibleSheltersCount: number
}

export interface SosPing {
  id: string
  lat: number
  lng: number
  headcount: number
  medicalNeeds: string
  note: string
  createdAt: string
  status: 'simulated_dispatched' | 'acknowledged'
}

/* ---------- Central Water Commission (inf.cwc.gov.in) flood forecasts ---------- */

export type CwcFloodStatus = 'normal' | 'warning' | 'danger' | 'unknown'

export interface CwcLevelPoint {
  /** Upstream timestamp string, e.g. "2026-12-12 06:00:00" */
  at: string
  /** Forecast water level in metres */
  level: number
}

export interface CwcStation {
  id: string
  name: string
  state: string
  basin: string
  subBasin: string
  lat: number
  lng: number
  normalLevel: number | null
  warningLevel: number | null
  dangerLevel: number | null
  agency: string
  stationType: string
  levels: CwcLevelPoint[]
  /** Latest inundation GeoJSON link from the upstream feed, when published */
  inundationGeoJsonUrl: string | null
  /** Latest "places likely at risk" link from the upstream feed, when published */
  placesAtRiskUrl: string | null
}

export interface CwcStationAssessment {
  station: CwcStation
  currentLevel: number | null
  currentAt: string | null
  currentStatus: CwcFloodStatus
  peakLevel: number | null
  peakAt: string | null
  peakStatus: CwcFloodStatus
  /** Peak minus current level (rising trend when positive) */
  trend: number | null
  distanceToHubballiKm: number
}
