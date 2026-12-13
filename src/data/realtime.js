import { apiUrl, isPythonBackendConfigured } from './api';
const CHANNEL_NAME = 'safe-shelter-live-sync';
let broadcastChannel = null;
function getBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined')
        return null;
    if (!broadcastChannel) {
        broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    }
    return broadcastChannel;
}
export function publishLocalSyncEvent(event) {
    const bc = getBroadcastChannel();
    bc?.postMessage(event);
}
export function subscribeToRealtimeUpdates(onEvent) {
    const cleanups = [];
    // Cross-tab BroadcastChannel sync (works in both Local Demo mode and as fast tab sync)
    const bc = getBroadcastChannel();
    if (bc) {
        const handler = (ev) => {
            if (ev.data)
                onEvent(ev.data);
        };
        bc.addEventListener('message', handler);
        cleanups.push(() => bc.removeEventListener('message', handler));
    }
    if (isPythonBackendConfigured) {
        const source = new EventSource(apiUrl('/events'));
        source.onmessage = () => onEvent({ type: 'full_refresh' });
        cleanups.push(() => source.close());
    }
    return () => {
        for (const fn of cleanups)
            fn();
    };
}
