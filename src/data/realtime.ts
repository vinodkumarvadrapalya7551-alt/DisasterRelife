import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Hazard, Shelter } from '../types'
import { isSupabaseConfigured, supabase } from './supabase'

export type SyncEvent =
  | { type: 'shelter_upsert'; shelter: Shelter }
  | { type: 'hazard_upsert'; hazard: Hazard }
  | { type: 'full_refresh' }

const CHANNEL_NAME = 'safe-shelter-live-sync'

let broadcastChannel: BroadcastChannel | null = null

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME)
  }
  return broadcastChannel
}

export function publishLocalSyncEvent(event: SyncEvent): void {
  const bc = getBroadcastChannel()
  bc?.postMessage(event)
}

export function subscribeToRealtimeUpdates(
  onEvent: (event: SyncEvent) => void
): () => void {
  const cleanups: Array<() => void> = []

  // Cross-tab BroadcastChannel sync (works in both Local Demo mode and as fast tab sync)
  const bc = getBroadcastChannel()
  if (bc) {
    const handler = (ev: MessageEvent<SyncEvent>) => {
      if (ev.data) onEvent(ev.data)
    }
    bc.addEventListener('message', handler)
    cleanups.push(() => bc.removeEventListener('message', handler))
  }

  // Supabase Realtime Postgres changes on shelters and hazards
  if (isSupabaseConfigured && supabase) {
    const channel: RealtimeChannel = supabase
      .channel('public:shelters-hazards-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shelters' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            onEvent({
              type: 'shelter_upsert',
              shelter: payload.new as Shelter,
            })
          } else {
            onEvent({ type: 'full_refresh' })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hazards' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            onEvent({
              type: 'hazard_upsert',
              hazard: payload.new as Hazard,
            })
          } else {
            onEvent({ type: 'full_refresh' })
          }
        }
      )
      .subscribe()

    cleanups.push(() => {
      void supabase?.removeChannel(channel)
    })
  }

  return () => {
    for (const fn of cleanups) fn()
  }
}
