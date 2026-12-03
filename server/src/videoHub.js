/**
 * Reparte UNA sola conexión de vídeo del DoorBird entre todas las pantallas.
 *
 * El D2101V solo admite un flujo de vídeo simultáneo, así que si cada
 * navegador abriera su propia conexión, el vídeo se cortaría en cuanto
 * hubiera dos pantallas (o la app del móvil) mirando a la vez.
 *
 * Funcionamiento:
 *  - Al conectarse el primer cliente se abre video.cgi en el DoorBird.
 *  - Se extraen los fotogramas JPEG (marcadores FFD8 ... FFD9) y se
 *    reenvían a cada cliente como multipart/x-mixed-replace propio.
 *  - Se guarda el último fotograma para que un cliente nuevo vea imagen
 *    al instante y para servir /api/snapshot sin abrir otra conexión.
 *  - Si no queda ningún cliente, se cierra la conexión tras unos segundos.
 */
const doorbird = require("./doorbird");

const BOUNDARY = "recepcionframe";
const IDLE_CLOSE_MS = 10000;
const RECONNECT_MS = 3000;
const MAX_BUFFER = 5 * 1024 * 1024;

const SOI = Buffer.from([0xff, 0xd8]);
const EOI = Buffer.from([0xff, 0xd9]);

const clients = new Set();
let upstream = null;
let connecting = false;
let buffer = Buffer.alloc(0);
let lastFrame = null;
let lastFrameAt = 0;
let idleTimer = null;
let reconnectTimer = null;

function writeFrame(res, frame) {
    res.write(
        `--${BOUNDARY}\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
    );
    res.write(frame);
    res.write("\r\n");
}

function onData(chunk) {
    buffer = Buffer.concat([buffer, chunk]);
    // Extraemos todos los JPEG completos que haya en el búfer.
    for (;;) {
        const start = buffer.indexOf(SOI);
        if (start === -1) {
            buffer = Buffer.alloc(0);
            return;
        }
        const end = buffer.indexOf(EOI, start + 2);
        if (end === -1) {
            if (start > 0) buffer = buffer.subarray(start);
            if (buffer.length > MAX_BUFFER) buffer = Buffer.alloc(0);
            return;
        }
        const frame = Buffer.from(buffer.subarray(start, end + 2));
        buffer = buffer.subarray(end + 2);
        lastFrame = frame;
        lastFrameAt = Date.now();
        for (const res of clients) writeFrame(res, frame);
    }
}

function closeUpstream() {
    if (upstream) {
        upstream.removeAllListeners();
        upstream.on("error", () => {});
        upstream.destroy();
        upstream = null;
    }
    buffer = Buffer.alloc(0);
}

function scheduleReconnect() {
    if (reconnectTimer || clients.size === 0) return;
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
    }, RECONNECT_MS);
}

async function connect() {
    if (upstream || connecting || clients.size === 0) return;
    connecting = true;
    try {
        console.log("[vídeo] Abriendo conexión con el DoorBird");
        const stream = await doorbird.openVideoStream();
        connecting = false;
        if (clients.size === 0) {
            stream.destroy();
            return;
        }
        upstream = stream;
        stream.on("data", onData);
        const onEnd = (err) => {
            console.warn(
                "[vídeo] Conexión con el DoorBird cerrada",
                err ? err.message : ""
            );
            closeUpstream();
            scheduleReconnect();
        };
        stream.on("error", onEnd);
        stream.on("end", () => onEnd());
    } catch (err) {
        connecting = false;
        console.error("[vídeo] No se pudo abrir el vídeo:", err.message);
        scheduleReconnect();
    }
}

/** Middleware Express para GET /api/video */
function handleVideo(req, res) {
    res.writeHead(200, {
        "Content-Type": `multipart/x-mixed-replace; boundary=${BOUNDARY}`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Connection: "close",
        "X-Accel-Buffering": "no",
    });

    clients.add(res);
    if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
    }
    // Imagen inmediata si tenemos un fotograma reciente.
    if (lastFrame && Date.now() - lastFrameAt < 5000) writeFrame(res, lastFrame);
    connect();

    req.on("close", () => {
        clients.delete(res);
        if (clients.size === 0 && !idleTimer) {
            idleTimer = setTimeout(() => {
                idleTimer = null;
                if (clients.size === 0) {
                    console.log("[vídeo] Sin espectadores, cerrando conexión");
                    closeUpstream();
                }
            }, IDLE_CLOSE_MS);
        }
    });
}

/** Último fotograma (si es reciente) o imagen nueva pedida a image.cgi. */
async function getSnapshot() {
    if (lastFrame && Date.now() - lastFrameAt < 2000) {
        return { buffer: lastFrame, contentType: "image/jpeg" };
    }
    return doorbird.getImage();
}

const viewers = () => clients.size;

module.exports = { handleVideo, getSnapshot, viewers };
