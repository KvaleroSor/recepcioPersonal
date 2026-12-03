import { apiUrl, authHeaders } from "../../../config/api";

/** URL del vídeo en directo (el servidor reparte una sola conexión al DoorBird). */
export const getLiveImageURL = () => apiUrl("/video", { withToken: true });

/** URL de una foto fija de la cámara. */
export const getSnapshotURL = () => apiUrl("/snapshot", { withToken: true });

async function post(path) {
    let response;
    try {
        response = await fetch(apiUrl(path), {
            method: "POST",
            headers: authHeaders(),
        });
    } catch (error) {
        throw new Error("No hay conexión con el servidor.");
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
