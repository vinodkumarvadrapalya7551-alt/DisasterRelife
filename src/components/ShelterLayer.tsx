import L from 'leaflet'
import { useEffect, useRef } from 'react'
import type { Shelter } from '../types'

interface ShelterLayerProps {
  map: L.Map
  shelters: Shelter[]
  selectedShelterId?: string | null
  backupShelterId?: string | null
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function ShelterLayer({
  map,
  shelters,
  selectedShelterId,
  backupShelterId,
}: ShelterLayerProps) {
  const layerRef = useRef<L.LayerGroup | null>(null)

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

    for (const s of shelters) {
      const freeBeds = Math.max(0, s.beds_total - s.beds_used)
      const isFullOrClosed = !s.is_open || freeBeds <= 0
      const isSelected = s.id === selectedShelterId
      const isBackup = s.id === backupShelterId

      const color = isFullOrClosed
        ? '#64748b'
        : freeBeds < 10
          ? '#fbbf24'
          : '#10b981'

      const ringColor = isSelected ? '#22d3ee' : isBackup ? '#38bdf8' : color

      const pct = s.beds_total > 0 ? Math.round((s.beds_used / s.beds_total) * 100) : 100
      const icon = L.divIcon({
        className: 'shelter-marker-icon',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <div style="display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:9999px;background:rgba(10,16,29,0.94);border:2px solid ${ringColor};box-shadow:0 8px 22px rgba(0,0,0,0.6),0 0 0 3px ${ringColor}26;white-space:nowrap;backdrop-filter:blur(8px);">
              <span style="width:8px;height:8px;border-radius:9999px;background:${color};box-shadow:0 0 8px ${color};display:inline-block;"></span>
              <span style="font-family:Manrope,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.02em;color:#f8fafc;">${
                !s.is_open ? 'CLOSED' : freeBeds === 0 ? 'FULL' : `${freeBeds} beds`
              }</span>
            </div>
            <div style="width:2px;height:7px;background:${ringColor};border-radius:0 0 2px 2px;"></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      })

      L.marker([s.lat, s.lng], { icon })
        .bindPopup(
          `<div style="min-width:220px;font-size:12px;line-height:1.5;">
            <div style="font-family:Manrope,sans-serif;font-weight:800;font-size:14px;color:#f8fafc;margin-bottom:5px;">${escapeHtml(s.name)}</div>
            <div style="display:inline-block;padding:2px 9px;border-radius:9999px;background:${color}24;color:${color};font-weight:700;font-size:10px;letter-spacing:0.05em;text-transform:uppercase;border:1px solid ${color}55;margin-bottom:8px;">
              ${!s.is_open ? 'Closed to arrivals' : freeBeds === 0 ? 'At full capacity' : `${freeBeds} of ${s.beds_total} beds available`}
            </div>
            <div style="height:6px;border-radius:9999px;background:rgba(255,255,255,0.1);overflow:hidden;margin-bottom:8px;">
              <div style="height:100%;width:${Math.min(100, pct)}%;border-radius:9999px;background:${color};"></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <div style="color:#cbd5e1;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);padding:6px 8px;border-radius:10px;">Food<br/><strong style="color:#f8fafc;font-size:13px;">${s.food_packets}</strong></div>
              <div style="color:#cbd5e1;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);padding:6px 8px;border-radius:10px;">Medical kits<br/><strong style="color:#f8fafc;font-size:13px;">${s.medical_kits}</strong></div>
            </div>
          </div>`
        )
        .addTo(group)
    }
  }, [shelters, selectedShelterId, backupShelterId])

  return null
}
