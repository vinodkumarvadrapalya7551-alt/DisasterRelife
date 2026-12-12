import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { assessCwcStation } from '../data/cwc'
import type { CwcStation } from '../types'

export interface FloodExtentStatus {
  loading: boolean
  loaded: number
  total: number
  error: string | null
}

interface FloodExtentLayerProps {
  map: L.Map
  stations: CwcStation[]
  onStatus?: (status: FloodExtentStatus) => void
}

const MAX_STATIONS = 3

const geoJsonCache = new Map<string, unknown>()

function pickExtentStations(stations: CwcStation[]): CwcStation[] {
  const assessed = stations
    .filter((s) => s.inundationGeoJsonUrl)
    .map((s) => assessCwcStation(s))
  const alertStations = assessed
    .filter((a) => a.peakStatus === 'danger' || a.peakStatus === 'warning')
    .sort((a, b) => a.distanceToHubballiKm - b.distanceToHubballiKm)
    .map((a) => a.station)
  const nearest = [...assessed]
    .sort((a, b) => a.distanceToHubballiKm - b.distanceToHubballiKm)
    .map((a) => a.station)

  const chosen: CwcStation[] = []
  for (const s of [...alertStations, ...nearest]) {
    if (!chosen.some((c) => c.id === s.id)) chosen.push(s)
    if (chosen.length >= MAX_STATIONS) break
  }
  return chosen
}

/**
 * Official CWC flood-inundation extent polygons (GeoJSON published by
 * aff.india-water.gov.in via inf.cwc.gov.in). Fetched on demand for at most
 * MAX_STATIONS stations — alert stations first, then nearest to Hubballi —
 * because each extent file is several MB.
 */
export function FloodExtentLayer({ map, stations, onStatus }: FloodExtentLayerProps) {
  const layerRef = useRef<L.LayerGroup | null>(null)
  const statusRef = useRef(onStatus)
  statusRef.current = onStatus

  useEffect(() => {
    const group = L.layerGroup().addTo(map)
    layerRef.current = group
    return () => {
      group.remove()
      layerRef.current = null
    }
  }, [map])

  useEffect(() => {
    const group = layerRef.current
    if (!group) return
    group.clearLayers()

    const chosen = pickExtentStations(stations)
    if (chosen.length === 0) {
      statusRef.current?.({ loading: false, loaded: 0, total: 0, error: 'No CWC stations loaded yet.' })
      return
    }

    let cancelled = false
    statusRef.current?.({ loading: true, loaded: 0, total: chosen.length, error: null })
    let loaded = 0
    let firstError: string | null = null

    const run = async () => {
      for (const station of chosen) {
        if (cancelled) return
        const url = station.inundationGeoJsonUrl!
        try {
          let data = geoJsonCache.get(url)
          if (!data) {
            const res = await fetch(url, { headers: { Accept: 'application/geo+json, application/json' } })
            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            data = (await res.json()) as unknown
            geoJsonCache.set(url, data)
          }
          if (cancelled) return
          const assessment = assessCwcStation(station)
          const color =
            assessment.peakStatus === 'danger'
              ? '#fb7185'
              : assessment.peakStatus === 'warning'
                ? '#f59e0b'
                : '#38bdf8'
          L.geoJSON(data as Parameters<typeof L.geoJSON>[0], {
            style: {
              color,
              weight: 1.5,
              opacity: 0.9,
              fillColor: color,
              fillOpacity: 0.22,
            },
          })
            .bindTooltip(
              `${station.name} — CWC inundation extent (peak ${assessment.peakLevel?.toFixed(2) ?? '—'} m)`,
              { className: 'dr-route-tooltip', sticky: true }
            )
            .addTo(group)
          loaded += 1
        } catch {
          if (!firstError) firstError = 'Could not download inundation extent from CWC.'
        }
        if (!cancelled) {
          statusRef.current?.({ loading: true, loaded, total: chosen.length, error: firstError })
        }
      }
      if (!cancelled) {
        statusRef.current?.({ loading: false, loaded, total: chosen.length, error: firstError })
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [map, stations])

  return null
}
