import { apiUrl, authHeaders } from "../../../config/api";

/** URL del vídeo en directo (el servidor reparte una sola conexión al DoorBird). */
export const getLiveImageURL = () => apiUrl("/video", { withToken: true });

/** URL de una foto fija de la cámara. */
export const getSnapshotURL = () => apiUrl("/snapshot", { withToken: true });

// Si el servidor no contesta en este tiempo, se avisa en lugar de quedarse
// "ABRIENDO…" indefinidamente.
const REQUEST_TIMEOUT_MS = 12000;

async function post(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
        response = await fetch(apiUrl(path), {
            method: "POST",
            headers: authHeaders(),
            signal: controller.signal,
            cache: "no-store",
        });
    } catch (error) {
        throw new Error(
            error.name === "AbortError"
                ? "El servidor no responde. Inténtalo de nuevo."
                : "No hay conexión con el servidor."
        );
    } finally {
        clearTimeout(timer);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
        throw new Error(data.message || `Error ${response.status}`);
    }
    return true;
}

/** Abre la puerta asociada al relé (1 = exterior, 2 = interior). */
export const openDoor = (relay) => post(`/open-door/${relay}`);

/** Enciende la luz infrarroja del videoportero. */
export const turnLightOn = () => post("/light-on");
