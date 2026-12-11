/**
 * Recepción Personal · servidor v2
 *
 * - API para el DoorBird (abrir puertas, luz, vídeo, foto).
 * - Recibe los eventos que envía el DoorBird (timbre, movimiento, RFID)
 *   y los reenvía en tiempo real a las pantallas por WebSocket (/api/ws).
 * - Vigila si el DoorBird está accesible y lo comunica a las pantallas.
 */
const http = require("http");
const express = require("express");
const config = require("./src/config");
const doorbird = require("./src/doorbird");
const videoHub = require("./src/videoHub");
const realtime = require("./src/realtime");
const doorbellMonitor = require("./src/doorbellMonitor");
const db = require("./src/db");
const { requireDevice, requireDoorbirdToken } = require("./src/auth");

const app = express();
app.set("trust proxy", "loopback, uniquelocal");
app.use(express.json());

// ---------------------------------------------------------------------------
// Estado del DoorBird (se consulta info.cgi cada minuto)
// ---------------------------------------------------------------------------
const STATUS_INTERVAL_MS = 60000;
const status = {
    online: false,
    deviceType: null,
    firmware: null,
    relays: config.doorbird.relays,
    checkedAt: null,
};

async function refreshStatus() {
    const wasOnline = status.online;
    try {
        const info = await doorbird.getInfo();
        Object.assign(status, info, { online: true });
        if (info.relays.length === 0) status.relays = config.doorbird.relays;
    } catch (err) {
        status.online = false;
        if (wasOnline || !status.checkedAt) {
            console.error("[doorbird] No responde:", err.message);
        }
    }
    status.checkedAt = new Date().toISOString();
    if (status.online !== wasOnline) {
        console.log(`[doorbird] ${status.online ? "En línea ✅" : "Sin conexión ❌"}`);
        realtime.broadcast({ type: "status", doorbird: { ...status } });
    }
}

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------
app.get("/api/health", (req, res) => {
    res.json({
        server: "ok",
        mock: config.mock,
        database: db.status(),
        doorbird: status,
        realtimeClients: realtime.clientCount(),
        videoViewers: videoHub.viewers(),
    });
});

// Abrir puerta. relay: "1" (exterior) o "2" (interior) en el D2101V.
const lastOpen = new Map();
app.post("/api/open-door/:relay", requireDevice, async (req, res) => {
    const { relay } = req.params;
    if (!status.relays.includes(relay)) {
        return res
            .status(400)
            .json({ success: false, message: `Relé "${relay}" no válido.` });
    }
    const now = Date.now();
    if (now - (lastOpen.get(relay) || 0) < config.openDoorCooldownMs) {
        return res
            .status(429)
            .json({ success: false, message: "Espera un momento antes de volver a abrir." });
    }
    lastOpen.set(relay, now);
    console.log(`[puerta] Abriendo relé ${relay} (pedido desde ${req.ip})`);

    try {
        await doorbird.openDoor(relay);
        console.log(`[puerta] Relé ${relay} activado${config.mock ? " (simulado)" : ""}`);
        realtime.broadcast({ type: "door-opened", relay, at: new Date().toISOString() });
        db.record("INSERT INTO aperturas_puerta (rele, ok, ip) VALUES ($1, true, $2)", [relay, req.ip]);
        res.json({ success: true, message: "Puerta abierta." });
    } catch (err) {
        lastOpen.delete(relay);
        const code = err.response ? `HTTP ${err.response.status}` : err.code || err.message;
        console.error(`[puerta] Error al abrir relé ${relay}: ${code}`);
        db.record("INSERT INTO aperturas_puerta (rele, ok, error, ip) VALUES ($1, false, $2, $3)", [
            relay,
            code,
            req.ip,
        ]);
        res.status(502).json({ success: false, message: "El videoportero no responde." });
    }
});

app.post("/api/light-on", requireDevice, async (req, res) => {
    try {
        await doorbird.lightOn();
        res.json({ success: true, message: "Luz encendida." });
    } catch (err) {
        console.error("[luz] Error:", err.message);
        res.status(502).json({ success: false, message: "El videoportero no responde." });
    }
});

app.get("/api/video", requireDevice, (req, res) => {
    if (config.mock) return res.status(503).send("Vídeo no disponible en modo simulación");
    videoHub.handleVideo(req, res);
});

app.get("/api/snapshot", requireDevice, async (req, res) => {
    if (config.mock) return res.status(503).send("Imagen no disponible en modo simulación");
    try {
        const { buffer, contentType } = await videoHub.getSnapshot();
        res.set("Cache-Control", "no-store").type(contentType || "image/jpeg").send(buffer);
    } catch (err) {
        console.error("[foto] Error:", err.message);
        res.status(502).send("El videoportero no responde.");
    }
});

// ---------------------------------------------------------------------------
// Eventos del DoorBird.
// Por defecto el servidor los escucha solo (monitor.cgi, ver src/doorbellMonitor.js).
// Como alternativa, el DoorBird también puede enviarlos con "HTTP(S) Calls":
//   http://SERVIDOR/api/doorbird/event/doorbell?token=DOORBIRD_EVENT_TOKEN
//   http://SERVIDOR/api/doorbird/event/motion?token=DOORBIRD_EVENT_TOKEN
//   http://SERVIDOR/api/doorbird/event/rfid?token=DOORBIRD_EVENT_TOKEN
// ---------------------------------------------------------------------------
const EVENT_TYPES = new Set(["doorbell", "motion", "rfid"]);
const lastEvent = new Map();

/**
 * Un evento del DoorBird (timbre, movimiento, RFID). Puede llegar por la
 * escucha de monitor.cgi o por un HTTP(S) Call; si llegan los dos a la vez,
 * solo se avisa una vez.
 */
function emitDoorbirdEvent(type, source) {
    const now = Date.now();
    if (now - (lastEvent.get(type) || 0) < config.eventCooldownMs) return;
    lastEvent.set(type, now);
    console.log(`[evento] ${type} (${source})`);
    realtime.broadcast({ type, at: new Date(now).toISOString() });
    db.record("INSERT INTO eventos_doorbird (tipo, origen) VALUES ($1, $2)", [
        type,
        source.startsWith("HTTP") ? "http" : source,
    ]);
}

function handleDoorbirdEvent(type, req, res) {
    res.status(200).send("ok");
    emitDoorbirdEvent(type, `HTTP desde ${req.ip}`);
}

app.get("/api/doorbird/event/:type", requireDoorbirdToken, (req, res) => {
    const { type } = req.params;
    if (!EVENT_TYPES.has(type)) return res.status(404).send("unknown event");
    handleDoorbirdEvent(type, req, res);
});

// Ruta antigua (v1). Se mantiene para no romper la configuración actual del DoorBird.
app.get("/api/doorbellPushed", requireDoorbirdToken, (req, res) =>
    handleDoorbirdEvent("doorbell", req, res)
);

// ---------------------------------------------------------------------------
// Historial (Postgres). Aún no lo usa la app; sirve para consultar y para la fase 3.
//   /api/historial/eventos?tipo=doorbell&limite=50
//   /api/historial/aperturas?limite=50
// ---------------------------------------------------------------------------
const limitFrom = (req) => Math.min(Math.max(parseInt(req.query.limite, 10) || 50, 1), 500);

app.get("/api/historial/eventos", requireDevice, async (req, res) => {
    const tipo = req.query.tipo;
    if (tipo && !EVENT_TYPES.has(tipo)) return res.status(400).json({ success: false, message: "Tipo no válido." });
    try {
        const { rows } = await db.query(
            `SELECT id, tipo, origen, fecha FROM eventos_doorbird
             WHERE ($1::text IS NULL OR tipo = $1) ORDER BY fecha DESC LIMIT $2`,
            [tipo || null, limitFrom(req)]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(503).json({ success: false, message: err.message });
    }
});

app.get("/api/historial/aperturas", requireDevice, async (req, res) => {
    try {
        const { rows } = await db.query(
            "SELECT id, rele, ok, error, fecha FROM aperturas_puerta ORDER BY fecha DESC LIMIT $1",
            [limitFrom(req)]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(503).json({ success: false, message: err.message });
    }
});

app.use("/api", (req, res) => res.status(404).json({ success: false, message: "Ruta no encontrada." }));

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------
const server = http.createServer(app);
realtime.attach(
    server,
    () => ({
        doorbird: { ...status },
        ui: { interiorBlinkSeconds: config.interiorBlinkSeconds },
    }),
    {
        // Vídeo en directo por WebSocket (en modo simulación no hay vídeo).
        "/api/video/ws": (ws) => (config.mock ? ws.close(1013, "mock") : videoHub.attachSocket(ws)),
    }
);

server.listen(config.port, () => {
    console.log(`🚀 Servidor en el puerto ${config.port}${config.mock ? " · MODO SIMULACIÓN" : ""}`);
    if (!config.accessToken) {
        console.warn("⚠️  ACCESS_TOKEN vacío: cualquiera en la red puede abrir la puerta.");
    }
    if (!config.doorbirdEventToken) {
        console.warn("⚠️  DOORBIRD_EVENT_TOKEN vacío: cualquiera puede simular el timbre.");
    }
    if (!config.mock && !config.doorbird.ip) {
        console.error("❌ Falta DOORBIRD_IP en el .env");
    }
    db.init();
    refreshStatus();
    setInterval(refreshStatus, STATUS_INTERVAL_MS);
    if (config.monitor && !config.mock && config.doorbird.ip) {
        doorbellMonitor.start(emitDoorbirdEvent);
    }
});
