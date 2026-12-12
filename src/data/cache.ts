import Dexie, { type Table } from 'dexie'
import type {
  AuditLogEntry,
  EmergencyContact,
  Hazard,
  OutboxReport,
  Shelter,
  SosPing,
} from '../types'

interface MetaRecord {
  key: string
  value: string
}

class SafeShelterDB extends Dexie {
  shelters!: Table<Shelter, string>
  hazards!: Table<Hazard, string>
  contacts!: Table<EmergencyContact, number>
  outbox!: Table<OutboxReport, string>
  meta!: Table<MetaRecord, string>
  auditLog!: Table<AuditLogEntry, number>
  sosPings!: Table<SosPing, string>

  constructor() {
    super('flood-safe-shelter-navigator-db')
    this.version(1).stores({
      shelters: 'id, node_id, is_open',
      hazards: 'id, status, severity, edge_id',
      contacts: 'id',
      outbox: 'id, created_at, sync_status',
      meta: 'key',
      auditLog: '++id, at',
      sosPings: 'id, createdAt',
    })
  }
}

export const db = new SafeShelterDB()

export interface CachedSnapshot {
  shelters: Shelter[]
  hazards: Hazard[]
  contacts: EmergencyContact[]
  lastSyncedAt: string | null
  auditLog: AuditLogEntry[]
  sosPings: SosPing[]
}

export async function loadSnapshotFromCache(): Promise<CachedSnapshot> {
  const [shelters, hazards, contacts, metaRow, auditLog, sosPings] = await Promise.all([
    db.shelters.toArray(),
    db.hazards.toArray(),
    db.contacts.toArray(),
    db.meta.get('lastSyncedAt'),
    db.auditLog.orderBy('id').reverse().limit(50).toArray(),
    db.sosPings.orderBy('createdAt').reverse().limit(25).toArray(),
  ])

  return {
    shelters,
    hazards,
    contacts,
    lastSyncedAt: metaRow?.value ?? null,
    auditLog,
    sosPings,
  }
}

export async function saveSnapshotToCache(params: {
  shelters: Shelter[]
  hazards: Hazard[]
  contacts: EmergencyContact[]
  syncedAt: string
}): Promise<void> {
  await db.transaction(
    'rw',
    [db.shelters, db.hazards, db.contacts, db.meta],
    async () => {
      await db.shelters.clear()
      await db.shelters.bulkPut(params.shelters)

      await db.hazards.clear()
      await db.hazards.bulkPut(params.hazards)

      await db.contacts.clear()
      await db.contacts.bulkPut(params.contacts)

      await db.meta.put({ key: 'lastSyncedAt', value: params.syncedAt })
    }
  )
}

export async function upsertCachedShelter(shelter: Shelter, syncedAt?: string): Promise<void> {
  await db.shelters.put(shelter)
  if (syncedAt) {
    await db.meta.put({ key: 'lastSyncedAt', value: syncedAt })
  }
}

export async function upsertCachedHazard(hazard: Hazard, syncedAt?: string): Promise<void> {
  await db.hazards.put(hazard)
  if (syncedAt) {
    await db.meta.put({ key: 'lastSyncedAt', value: syncedAt })
  }
}

export async function appendLocalAuditLog(entry: Omit<AuditLogEntry, 'id'>): Promise<AuditLogEntry> {
  const id = await db.auditLog.add(entry as AuditLogEntry)
  return { ...entry, id }
}

export async function saveSosPingToCache(ping: SosPing): Promise<void> {
  await db.sosPings.put(ping)
}

export async function clearLocalCache(): Promise<void> {
  await db.transaction(
    'rw',
    [db.shelters, db.hazards, db.contacts, db.outbox, db.meta, db.auditLog, db.sosPings],
    async () => {
      await Promise.all([
        db.shelters.clear(),
        db.hazards.clear(),
        db.contacts.clear(),
        db.outbox.clear(),
        db.meta.clear(),
        db.auditLog.clear(),
        db.sosPings.clear(),
      ])
    }
  )
}
