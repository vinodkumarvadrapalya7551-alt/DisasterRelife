import { db } from './cache';
export async function enqueueOfflineReport(report) {
    const item = {
        ...report,
        sync_status: 'queued',
    };
    await db.outbox.put(item);
    return item;
}
export async function listOutboxReports() {
    return db.outbox.orderBy('created_at').toArray();
}
export async function removeOutboxReport(id) {
    await db.outbox.delete(id);
}
export async function updateOutboxStatus(id, syncStatus, errorMessage) {
    await db.outbox.update(id, {
        sync_status: syncStatus,
        error_message: errorMessage,
    });
}
/**
 * Flushes queued offline hazard reports once connectivity returns.
 * Uses the client-generated UUID so retries are idempotent and cannot duplicate reports.
 */
export async function flushOutbox(sender) {
    const queued = await listOutboxReports();
    const sentIds = [];
    const failedIds = [];
    for (const item of queued) {
        try {
            await updateOutboxStatus(item.id, 'syncing');
            await sender(item);
            await removeOutboxReport(item.id);
            sentIds.push(item.id);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : 'Sync failed';
            await updateOutboxStatus(item.id, 'failed', msg);
            failedIds.push(item.id);
        }
    }
    return { sentIds, failedIds };
}
