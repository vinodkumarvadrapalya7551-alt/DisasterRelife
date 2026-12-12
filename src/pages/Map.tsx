import L from 'leaflet'
import {
  BedDouble,
  Building2,
  Clock,
  Layers,
  Loader2,
  LocateFixed,
  Moon,
  Radar,
  Route as RouteIcon,
  Satellite,
  Sun,
  TriangleAlert,
  Waves,
  X,
} from 'lucide-react'
import { useCallback, useRef, useState, type ComponentType } from 'react'
import { CwcStationLayer } from '../components/CwcStationLayer'
import { FloodExtentLayer, type FloodExtentStatus } from '../components/FloodExtentLayer'
import { HazardLayer } from '../components/HazardLayer'
import { MapView, type MapBaseStyle } from '../components/MapView'
import { RouteLayer } from '../components/RouteLayer'
import { RoutePanel } from '../components/RoutePanel'
import { ShelterLayer } from '../components/ShelterLayer'
import { HUBBALLI_GRAPH } from '../routing/graph'
import { useAppStore } from '../store/useAppStore'

type LayerKey = 'route' | 'hazards' | 'pending' | 'shelters' | 'cwcStations' | 'inundation' | 'graph'

const LEGEND_ITEMS: Array<{ swatchClass: string; label: string }> = [
  { swatchClass: 'bg-emerald-400', label: 'Safe Route' },
  { swatchClass: 'border-t-2 border-dashed border-sky-400', label: 'Backup Route' },
  { swatchClass: 'bg-rose-500', label: 'Blocked Road' },
  { swatchClass: 'bg-orange-400', label: '3× / 1.3× Cost' },
  { swatchClass: 'bg-emerald-500', label: 'Shelter Open' },
  { swatchClass: 'bg-slate-500', label: 'Full / Closed' },
  { swatchClass: 'bg-cyan-300 ring-2 ring-cyan-300/40', label: 'CWC Station' },
  { swatchClass: 'bg-sky-400/40 border border-sky-300', label: 'Inundation' },
]

function LayerToggleRow({
  icon: Icon,
  tileClass,
  title,
  desc,
  checked,
  onChange,
}: {
  icon: ComponentType<{ className?: string }>
  tileClass: string
  title: string
  desc: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/6"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${tileClass}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-white">{title}</span>
        <span className="block truncate text-[11px] text-slate-400">{desc}</span>
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${
          checked ? 'bg-gradient-to-r from-emerald-400 to-cyan-400' : 'bg-white/12'
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export function MapPage() {
  const shelters = useAppStore((s) => s.shelters)
  const hazards = useAppStore((s) => s.hazards)
  const userLocation = useAppStore((s) => s.userLocation)
  const routeResult = useAppStore((s) => s.routeResult)
  const cwcStations = useAppStore((s) => s.cwcStations)
  const cwcLoading = useAppStore((s) => s.cwcLoading)
  const isOnline = useAppStore((s) => s.isOnline)
  const staffProfile = useAppStore((s) => s.staffProfile)
  const setUserLocation = useAppStore((s) => s.setUserLocation)

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    route: true,
    hazards: true,
    pending: false,
    shelters: true,
    cwcStations: true,
    inundation: false,
    graph: false,
  })
  const [baseStyle, setBaseStyle] = useState<MapBaseStyle>('dark')
  const [showLayersPanel, setShowLayersPanel] = useState(false)
  const [inundationStatus, setInundationStatus] = useState<FloodExtentStatus>({
    loading: false,
    loaded: 0,
    total: 0,
    error: null,
  })
  const mapInstanceRef = useRef<L.Map | null>(null)

  const toggleLayer = useCallback((key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      setUserLocation(lat, lng, 'Pinned on map')
    },
    [setUserLocation]
  )

  const handleCenterOnRoute = useCallback(() => {
    const map = mapInstanceRef.current
    if (!map) return
    const primary = routeResult?.primary
    if (primary && primary.nodePath.length >= 2) {
      const nodeMap = new Map(HUBBALLI_GRAPH.nodes.map((n) => [n.id, n]))
      const pts: L.LatLngExpression[] = [
        [userLocation.lat, userLocation.lng],
        ...primary.nodePath
          .map((id) => nodeMap.get(id))
          .filter((n): n is NonNullable<typeof n> => Boolean(n))
          .map((n) => [n.lat, n.lng] as [number, number]),
      ]
      map.flyToBounds(L.latLngBounds(pts), { padding: [56, 56], maxZoom: 16, duration: 0.9 })
    } else {
      map.flyTo([userLocation.lat, userLocation.lng], Math.max(map.getZoom(), 14), { duration: 0.7 })
    }
  }, [routeResult, userLocation])

  const openShelters = shelters.filter((s) => s.is_open).length
  const bedsFree = shelters.reduce(
    (sum, s) => sum + (s.is_open ? Math.max(0, s.beds_total - s.beds_used) : 0),
    0
  )
  const confirmedHazards = hazards.filter((h) => h.status === 'confirmed').length
  const pendingHazards = hazards.filter((h) => h.status === 'pending').length
  const isVerifier = staffProfile?.role === 'verifier'

  return (
    <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 pb-20 lg:h-[calc(100dvh-101px)] lg:grid-cols-[404px_1fr] lg:gap-4 lg:p-4">
      <RoutePanel
        showGraphLines={layers.graph}
        onToggleGraphLines={() => toggleLayer('graph')}
        onCenterOnRoute={handleCenterOnRoute}
      />

      <div className="relative order-1 h-[60dvh] min-h-[420px] overflow-hidden bg-night-900 shadow-glass lg:order-2 lg:h-full lg:min-h-0 lg:rounded-3xl lg:border lg:border-white/10">
        <MapView
          center={[userLocation.lat, userLocation.lng]}
          zoom={14}
          showGraphLines={layers.graph}
          baseStyle={baseStyle}
          onMapClick={handleMapClick}
          onMapReady={(m) => {
            mapInstanceRef.current = m
          }}
        >
          {(map) => (
            <>
              {layers.inundation && (
                <FloodExtentLayer map={map} stations={cwcStations} onStatus={setInundationStatus} />
              )}
              {(layers.hazards || layers.pending) && (
                <HazardLayer
                  map={map}
                  hazards={hazards}
                  includeConfirmed={layers.hazards}
                  includePending={layers.pending && isVerifier}
                />
              )}
              {layers.shelters && (
                <ShelterLayer
                  map={map}
                  shelters={shelters}
                  selectedShelterId={routeResult?.primary?.shelter.id}
                  backupShelterId={routeResult?.backup?.shelter.id}
                />
              )}
              {layers.route && (
                <RouteLayer
                  map={map}
                  userLocation={userLocation}
                  snappedNodeId={routeResult?.snappedStartNode.id}
                  primary={routeResult?.primary ?? null}
                  backup={routeResult?.backup ?? null}
                />
              )}
              {layers.cwcStations && <CwcStationLayer map={map} stations={cwcStations} />}
            </>
          )}
        </MapView>

        {/* Live situation stats — top-left glass pill row */}
        <div className="pointer-events-none absolute top-3 left-3 z-[400] flex flex-wrap gap-1.5 sm:top-4 sm:left-4">
          <span className="glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200">
            <Building2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            {openShelters}/{shelters.length} open
          </span>
          <span className="glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200">
            <BedDouble className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span className="font-mono">{bedsFree}</span> beds free
          </span>
          <span className="glass-flat inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-200">
            <TriangleAlert className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
            <span className="font-mono">{confirmedHazards}</span> hazards live
          </span>
        </div>

        {/* Map actions — top-right */}
        <div className="absolute top-14 right-3 z-[400] flex flex-col gap-2 sm:top-4 sm:right-4">
          <button
            type="button"
            onClick={handleCenterOnRoute}
            className="icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md"
            aria-label="Centre map on safe route"
            title="Centre on safe route"
          >
            <LocateFixed className="h-5 w-5 text-cyan-300" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowLayersPanel((v) => !v)}
            aria-pressed={showLayersPanel}
            aria-expanded={showLayersPanel}
            className={`icon-btn bg-[#0a101d]/90 shadow-glass backdrop-blur-md ${
              showLayersPanel ? 'border-cyan-400/60 text-cyan-200' : ''
            }`}
            aria-label="Toggle map layers panel"
            title="Map layers"
          >
            <Layers className={`h-5 w-5 ${showLayersPanel ? 'text-cyan-300' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {/* Hint pill — top-centre on desktop, clear of stats and actions */}
        <div className="pointer-events-none absolute top-4 left-1/2 z-[400] hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/10 bg-[#060a13]/85 px-3 py-1.5 text-[11px] font-medium text-slate-300 shadow-glass backdrop-blur-md lg:flex">
          Tap anywhere to move your start pin
        </div>

        {/* Layers panel — base map, visualization layers, legend */}
        {showLayersPanel && (
          <div
            className="glass animate-scale-in absolute top-[160px] right-3 left-3 z-[410] max-h-[calc(100dvh-240px)] origin-top-right overflow-y-auto p-4 sm:top-[120px] sm:right-4 sm:left-auto sm:w-[322px] sm:max-h-[calc(100dvh-180px)]"
            role="region"
            aria-label="Map layers"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 font-display text-sm font-extrabold text-white">
                <Layers className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                Map Layers
              </span>
              <button
                type="button"
                onClick={() => setShowLayersPanel(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                aria-label="Close layers panel"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Base map */}
            <p className="eyebrow mb-2 text-slate-400">Base Map</p>
            <div className="segmented" role="group" aria-label="Base map style">
              <button type="button" aria-pressed={baseStyle === 'dark'} onClick={() => setBaseStyle('dark')} className="segmented-btn" data-active={baseStyle === 'dark'}>
                <Moon className="h-4 w-4" aria-hidden="true" /> Dark
              </button>
              <button type="button" aria-pressed={baseStyle === 'light'} onClick={() => setBaseStyle('light')} className="segmented-btn" data-active={baseStyle === 'light'}>
                <Sun className="h-4 w-4" aria-hidden="true" /> Light
              </button>
              <button type="button" aria-pressed={baseStyle === 'satellite'} onClick={() => setBaseStyle('satellite')} className="segmented-btn" data-active={baseStyle === 'satellite'}>
                <Satellite className="h-4 w-4" aria-hidden="true" /> Satellite
              </button>
            </div>
            {!isOnline && (
              <p className="mt-1.5 text-[11px] text-amber-300">
                Offline — tiles paused, vector road graph is shown instead.
              </p>
            )}

            {/* Visualization layers */}
            <p className="eyebrow mt-5 mb-1.5 text-slate-400">Visualization Layers</p>
            <div className="space-y-0.5">
              <LayerToggleRow
                icon={RouteIcon}
                tileClass="bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                title="Safe Route & My Location"
                desc="Dijkstra path + backup corridor"
                checked={layers.route}
                onChange={() => toggleLayer('route')}
              />
              <LayerToggleRow
                icon={TriangleAlert}
                tileClass="bg-rose-500/15 text-rose-300 ring-rose-400/30"
                title="Confirmed Flood Hazards"
                desc={`${confirmedHazards} verified · roads re-routed around them`}
                checked={layers.hazards}
                onChange={() => toggleLayer('hazards')}
              />
              {isVerifier && (
                <LayerToggleRow
                  icon={Clock}
                  tileClass="bg-sky-500/15 text-sky-300 ring-sky-400/30"
                  title="Pending Reports"
                  desc={`${pendingHazards} awaiting verification (no routing effect)`}
                  checked={layers.pending}
                  onChange={() => toggleLayer('pending')}
                />
              )}
              <LayerToggleRow
                icon={Building2}
                tileClass="bg-cyan-500/15 text-cyan-300 ring-cyan-400/30"
                title="Shelters & Capacity"
                desc={`${openShelters} open · ${bedsFree} beds free`}
                checked={layers.shelters}
                onChange={() => toggleLayer('shelters')}
              />
              <LayerToggleRow
                icon={Radar}
                tileClass="bg-cyan-500/15 text-cyan-300 ring-cyan-400/30"
                title="CWC River Stations"
                desc={cwcStations.length > 0 ? `${cwcStations.length} live CWC stations` : cwcLoading ? 'Connecting to inf.cwc.gov.in…' : 'Live CWC water levels'}
                checked={layers.cwcStations}
                onChange={() => toggleLayer('cwcStations')}
              />
              <LayerToggleRow
                icon={Waves}
                tileClass="bg-sky-500/15 text-sky-300 ring-sky-400/30"
                title="Flood Inundation Extent"
                desc="Official CWC flood-area polygons (GeoJSON)"
                checked={layers.inundation}
                onChange={() => toggleLayer('inundation')}
              />
              {layers.inundation && (
                <p className="px-2.5 pt-1 text-[11px] leading-relaxed">
                  {inundationStatus.loading ? (
                    <span className="inline-flex items-center gap-1.5 text-sky-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Downloading extent {inundationStatus.loaded}/{inundationStatus.total} from CWC…
                    </span>
                  ) : inundationStatus.error ? (
                    <span className="text-rose-300">{inundationStatus.error}</span>
                  ) : inundationStatus.loaded > 0 ? (
                    <span className="text-emerald-300">
                      Showing {inundationStatus.loaded} official extent{inundationStatus.loaded === 1 ? '' : 's'} — zoom out to see them.
                    </span>
                  ) : (
                    <span className="text-slate-400">No CWC stations loaded yet — enable CWC stations first.</span>
                  )}
                </p>
              )}
              <LayerToggleRow
                icon={RouteIcon}
                tileClass="bg-violet-500/15 text-violet-300 ring-violet-400/30"
                title="Road Graph Skeleton"
                desc={`${HUBBALLI_GRAPH.nodes.length} nodes · ${HUBBALLI_GRAPH.edges.length} segments`}
                checked={layers.graph}
                onChange={() => toggleLayer('graph')}
              />
            </div>

            {/* Legend */}
            <p className="eyebrow mt-5 mb-2 text-slate-400">Legend</p>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-slate-300">
              {LEGEND_ITEMS.map((item) => (
                <li key={item.label} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.swatchClass}`} aria-hidden="true" />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
