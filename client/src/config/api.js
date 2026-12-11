/**
 * Direcciones del servidor y token de la tablet.
 *
 * En producción la app y la API se sirven desde el mismo sitio
 * (http://IP_SERVIDOR), así que basta con rutas relativas "/api/...".
 * En desarrollo, src/setupProxy.js reenvía /api al servidor local.
 */
const TOKEN_KEY = "recepcion.deviceToken";

// Solo para casos especiales (API en otra máquina). Normalmente vacío.
export const API_BASE_URL = (process.env.REACT_APP_API_URL || "").replace(/\/$/, "");

let memoryToken = "";

/**
 * La tablet se autoriza una vez abriendo http://IP_SERVIDOR/?token=XXXX.
 * Guardamos el token y lo quitamos de la barra de direcciones.
 */
function captureTokenFromUrl() {
    const url = new URL(window.location.href);
    const token = url.searchParams.get("token");
    if (!token) return;
    memoryToken = token;
    try {
        window.localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
        // Sin almacenamiento disponible: el token dura mientras la página esté abierta.
    }
    url.searchParams.delete("token");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}
captureTokenFromUrl();

export function getDeviceToken() {
    if (memoryToken) return memoryToken;
    try {
        return window.localStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
        return "";
    }
}

export function apiUrl(path, { withToken = false } = {}) {
    const url = `${API_BASE_URL}/api${path}`;
    const token = getDeviceToken();
    if (!withToken || !token) return url;
    return `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
}

export function authHeaders() {
    const token = getDeviceToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
}

export function websocketUrl(path = "/ws") {
    // http -> ws, https -> wss
    const base = (API_BASE_URL || window.location.origin).replace(/^http/, "ws");
    const token = getDeviceToken();
    return `${base}/api${path}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}
