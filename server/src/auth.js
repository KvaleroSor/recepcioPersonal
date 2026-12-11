/**
 * Autorización por dispositivo.
 *
 * La tablet se autoriza una sola vez abriendo http://SERVIDOR/?token=XXXX;
 * el cliente guarda el token y lo envía en cada petición. No hay login
 * para la persona usuaria.
 */
const crypto = require("crypto");
const config = require("./config");

function safeEqual(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function tokenFromRequest(req) {
    const header = req.headers.authorization || "";
    if (header.startsWith("Bearer ")) return header.slice(7).trim();
    const { searchParams } = new URL(req.url, "http://localhost");
    return searchParams.get("token") || "";
}

/** Si no hay ACCESS_TOKEN configurado, todo está permitido (modo pruebas). */
function isValidToken(token) {
    if (!config.accessToken) return true;
    return Boolean(token) && safeEqual(token, config.accessToken);
}

function requireDevice(req, res, next) {
    if (isValidToken(tokenFromRequest(req))) return next();
    res.status(401).json({ success: false, message: "Dispositivo no autorizado." });
}

/** Protege las llamadas que hace el propio DoorBird al servidor. */
function requireDoorbirdToken(req, res, next) {
    if (!config.doorbirdEventToken) return next();
    if (safeEqual(req.query.token || "", config.doorbirdEventToken)) return next();
    console.warn(`[auth] Evento DoorBird rechazado desde ${req.ip}`);
    res.status(401).send("unauthorized");
}

module.exports = { tokenFromRequest, isValidToken, requireDevice, requireDoorbirdToken };
