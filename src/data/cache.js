import Dexie from 'dexie';
class SafeShelterDB extends Dexie {
    shelters;
    hazards;
    contacts;
    outbox;
    meta;
    auditLog;
    sosPings;
    constructor() {
        super('flood-safe-shelter-navigator-db');
        this.version(1).stores({
            shelters: 'id, node_id, is_open',
            hazards: 'id, status, severity, edge_id',
            contacts: 'id',
            outbox: 'id, created_at, sync_status',
            meta: 'key',
            auditLog: '++id, at',
            sosPings: 'id, createdAt',
        });
    }
}
export const db = new SafeShelterDB();
export async function loadSnapshotFromCache() {
    const [shelters, hazards, contacts, metaRow, auditLog, sosPings] = await Promise.all([
        db.shelters.toArray(),
        db.hazards.toArray(),
        db.contacts.toArray(),
        db.meta.get('lastSyncedAt'),
        db.auditLog.orderBy('id').reverse().limit(50).toArray(),
        db.sosPings.orderBy('createdAt').reverse().limit(25).toArray(),
    ]);
    return {
        shelters,
        hazards,
        contacts,
        lastSyncedAt: metaRow?.value ?? null,
        auditLog,
        sosPings,
    };
}
export async function saveSnapshotToCache(params) {
    await db.transaction('rw', [db.shelters, db.hazards, db.contacts, db.meta], async () => {
        await db.shelters.clear();
        await db.shelters.bulkPut(params.shelters);
        await db.hazards.clear();
        await db.hazards.bulkPut(params.hazards);
        await db.contacts.clear();
        await db.contacts.bulkPut(params.contacts);
        await db.meta.put({ key: 'lastSyncedAt', value: params.syncedAt });
    });
}
export async function upsertCachedShelter(shelter, syncedAt) {
    await db.shelters.put(shelter);
    if (syncedAt) {
        await db.meta.put({ key: 'lastSyncedAt', value: syncedAt });
    }
}
export async function upsertCachedHazard(hazard, syncedAt) {
    await db.hazards.put(hazard);
    if (syncedAt) {
        await db.meta.put({ key: 'lastSyncedAt', value: syncedAt });
    }
}
export async function appendLocalAuditLog(entry) {
    const id = await db.auditLog.add(entry);
    return { ...entry, id };
}
export async function saveSosPingToCache(ping) {
    await db.sosPings.put(ping);
}
export async function clearLocalCache() {
    await db.transaction('rw', [db.shelters, db.hazards, db.contacts, db.outbox, db.meta, db.auditLog, db.sosPings], async () => {
        await Promise.all([
            db.shelters.clear(),
            db.hazards.clear(),
            db.contacts.clear(),
            db.outbox.clear(),
            db.meta.clear(),
            db.auditLog.clear(),
            db.sosPings.clear(),
        ]);
    });
}
