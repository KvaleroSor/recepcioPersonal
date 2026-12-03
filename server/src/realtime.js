/**
 * Notificaciones en tiempo real por WebSocket (ruta /api/ws).
 *
 * Mensajes que se envían a los clientes:
 *   { type: "doorbell", at }             -> han llamado al timbre
 *   { type: "motion", at }               -> movimiento delante de la puerta
 *   { type: "door-opened", relay, at }   -> se ha abierto una puerta
 *   { type: "status", doorbird: {...} }  -> estado de conexión del DoorBird
 */
const { WebSocketServer } = require("ws");
const { isValidToken, tokenFromRequest } = require("./auth");

const HEARTBEAT_MS = 30000;

let wss = null;
let getStatus = () => ({});

function attach(server, statusProvider) {
    getStatus = statusProvider;
    wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (req, socket, head) => {
        const { pathname } = new URL(req.url, "http://localhost");
        if (pathname !== "/api/ws" || !isValidToken(tokenFromRequest(req))) {
            socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
            socket.destroy();
            return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
            wss.emit("connection", ws, req);
        });
    });

    wss.on("connection", (ws, req) => {
        console.log(
            `[ws] Cliente conectado (${req.socket.remoteAddress}). Total: ${wss.clients.size}`
        );
        ws.isAlive = true;
        ws.on("pong", () => {
            ws.isAlive = true;
        });
        ws.on("close", () => {
            console.log(`[ws] Cliente desconectado. Total: ${wss.clients.size}`);
        });
        ws.send(JSON.stringify({ type: "status", ...getStatus() }));
    });

    // Detecta y cierra conexiones muertas (tablet que pierde la WiFi, etc.)
    const interval = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) return ws.terminate();
            ws.isAlive = false;
            ws.ping();
        });
    }, HEARTBEAT_MS);
    wss.on("close", () => clearInterval(interval));
}

function broadcast(data) {
    if (!wss) return;
    const message = JSON.stringify(data);
    console.log("[ws] Enviando:", message);
    wss.clients.forEach((client) => {
        if (client.readyState === client.OPEN) client.send(message);
    });
}

const clientCount = () => (wss ? wss.clients.size : 0);

module.exports = { attach, broadcast, clientCount };
