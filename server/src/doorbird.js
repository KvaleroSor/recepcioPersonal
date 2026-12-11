/**
 * Cliente mínimo de la API LAN del DoorBird (bha-api).
 * Documentación: https://www.doorbird.com/api
 */
const axios = require("axios");
const config = require("./config");

const { ip, user, password, timeoutMs } = config.doorbird;

const http = axios.create({
    baseURL: `http://${ip}/bha-api/`,
    auth: { username: user || "", password: password || "" },
    timeout: timeoutMs,
});

/** Información del equipo: modelo, firmware y relés disponibles. */
async function getInfo() {
    if (config.mock) {
        return {
            deviceType: "DoorBird (simulado)",
            firmware: "mock",
            relays: config.doorbird.relays,
        };
    }
    const { data } = await http.get("info.cgi");
    const version = data?.BHA?.VERSION?.[0] || {};
    return {
        deviceType: version["DEVICE-TYPE"] || "desconocido",
        firmware: version.FIRMWARE || "desconocido",
        relays: (version.RELAYS || []).map(String),
    };
}

/** Activa un relé (abre la puerta asociada). */
async function openDoor(relay) {
    if (config.mock) return;
    await http.get("open-door.cgi", { params: { r: relay } });
}

/** Enciende los LED infrarrojos (visión nocturna). */
async function lightOn() {
    if (config.mock) return;
    await http.get("light-on.cgi");
}

/** Imagen JPEG actual de la cámara. */
async function getImage() {
    const { data, headers } = await http.get("image.cgi", {
        responseType: "arraybuffer",
    });
    return { buffer: Buffer.from(data), contentType: headers["content-type"] };
}

/** Flujo MJPEG en directo (el D2101V solo admite uno a la vez). */
async function openVideoStream() {
    const response = await http.get("video.cgi", {
        responseType: "stream",
        timeout: 0,
    });
    return response.data;
}

/**
 * Flujo de eventos (monitor.cgi): timbre y sensor de movimiento.
 * El DoorBird admite hasta 8 a la vez.
 */
async function openMonitorStream(events) {
    const response = await http.get("monitor.cgi", {
        params: { ring: events.join(",") },
        responseType: "stream",
        timeout: 0,
    });
    return response.data;
}

module.exports = { getInfo, openDoor, lightOn, getImage, openVideoStream, openMonitorStream };
