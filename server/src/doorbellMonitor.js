/**
 * Escucha del timbre y del sensor de movimiento SIN configurar nada en el DoorBird.
 *
 * El servidor abre monitor.cgi (API LAN del DoorBird) y deja la conexión abierta.
 * El DoorBird envía por ella líneas de texto como:
 *     doorbell:H        -> están pulsando el timbre
 *     doorbell:L        -> se ha soltado
 *     motionsensor:H    -> hay movimiento
 * Avisamos cuando un evento pasa de L a H (flanco de subida).
 *
 * Si la conexión se corta, se reconecta sola con esperas crecientes.
 */
const doorbird = require("./doorbird");

const MIN_RETRY_MS = 2000; // el DoorBird admite como mucho 1 conexión nueva por segundo
const MAX_RETRY_MS = 60000;
const LINE_RE = /(doorbell|motionsensor):([HL])/g;

function start(onEvent) {
    let retryMs = MIN_RETRY_MS;
    let stream = null;
    let stopped = false;
    let timer = null;
    const state = { doorbell: "L", motionsensor: "L" };

    const scheduleReconnect = (reason) => {
        if (stopped || timer) return;
        console.warn(`[monitor] Conexión perdida (${reason}). Reintento en ${retryMs / 1000}s`);
        timer = setTimeout(() => {
            timer = null;
            connect();
        }, retryMs);
        retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };

    const connect = async () => {
        if (stopped) return;
        try {
            stream = await doorbird.openMonitorStream(["doorbell", "motionsensor"]);
        } catch (err) {
            const code = err.response?.status;
            let reason = err.message;
            if (code === 401) reason = "usuario o contraseña incorrectos";
            if (code === 423) reason = "DoorBird bloqueado 1 min por credenciales erróneas";
            if (code === 509) reason = "DoorBird sin conexiones de monitorización libres";
            scheduleReconnect(reason);
            return;
        }

        console.log("[monitor] Escuchando timbre y movimiento del DoorBird");
        retryMs = MIN_RETRY_MS;
        // Detecta conexiones muertas aunque no lleguen eventos durante horas.
        if (stream.socket) stream.socket.setKeepAlive(true, 30000);
        let pending = "";

        stream.on("data", (chunk) => {
            pending += chunk.toString("latin1");
            let match;
            let lastIndex = 0;
            LINE_RE.lastIndex = 0;
            while ((match = LINE_RE.exec(pending)) !== null) {
                const [, name, value] = match;
                if (value === "H" && state[name] !== "H") {
                    onEvent(name === "doorbell" ? "doorbell" : "motion", "monitor");
                }
                state[name] = value;
                lastIndex = LINE_RE.lastIndex;
            }
            // Guardamos solo el final por si una línea llega partida en dos trozos.
            pending = pending.slice(Math.max(lastIndex, pending.length - 32));
        });

        const onClose = (err) => {
            if (stream) stream.removeAllListeners();
            stream = null;
            scheduleReconnect(err ? err.message : "fin del flujo");
        };
        stream.on("error", onClose);
        stream.on("end", () => onClose());
    };

    connect();

    return () => {
        stopped = true;
        clearTimeout(timer);
        if (stream) stream.destroy();
    };
}

module.exports = { start };
