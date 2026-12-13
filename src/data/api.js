const configuredApiUrl = import.meta.env.VITE_API_URL;
export const isPythonBackendConfigured = Boolean(configuredApiUrl?.trim());
const apiBaseUrl = configuredApiUrl?.trim().replace(/\/+$/, '') ?? '';
const ACCESS_TOKEN_KEY = 'disasterrelife-api-access-token';
const SESSION_KEY = 'disasterrelife-api-session';
function storedToken() {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(ACCESS_TOKEN_KEY);
}
export function saveApiSession(session) {
    localStorage.setItem(ACCESS_TOKEN_KEY, session.access_token);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
export function getCachedApiSession() {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(SESSION_KEY);
    if (!raw)
        return null;
    try {
        const session = JSON.parse(raw);
        if (typeof session === 'object' &&
            session !== null &&
            'access_token' in session &&
            typeof session.access_token === 'string' &&
            'user' in session &&
            typeof session.user === 'object' &&
            session.user !== null &&
            'id' in session.user &&
            typeof session.user.id === 'string') {
            return session;
        }
    }
    catch {
        return null;
    }
    return null;
}
export function clearApiAccessToken() {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
}
export function apiUrl(path) {
    return `${apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}
export async function apiRequest(path, options = {}) {
    const headers = new Headers(options.headers);
    const token = storedToken();
    if (token)
        headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(apiUrl(path), { ...options, headers });
    let payload;
    try {
        payload = await response.json();
    }
    catch {
        throw new Error(`Backend returned an invalid response (${response.status}).`);
    }
    if (!response.ok) {
        const detail = typeof payload === 'object' &&
            payload !== null &&
            'detail' in payload &&
            typeof payload.detail === 'string'
            ? payload.detail
            : `Backend request failed (${response.status}).`;
        if (response.status === 401 && token)
            clearApiAccessToken();
        throw new Error(detail);
    }
    return payload;
}
export async function ensureAnonymousSession() {
    const session = await apiRequest('/auth/anonymous', {
        method: 'POST',
    });
    saveApiSession(session);
    return session;
}
export async function signInToPythonBackend(email, password) {
    const session = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
    saveApiSession(session);
    return session;
}
