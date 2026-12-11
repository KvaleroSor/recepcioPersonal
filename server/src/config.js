/**
 * Configuración centralizada a partir de variables de entorno.
 * Ver server/.env.example para la descripción de cada una.
 */
require("dotenv").config({ quiet: true });

const list = (value, fallback) =>
    (value || fallback)
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);

const config = {
    port: Number(process.env.PORT) || 5001,

    // Modo simulación: no se habla con el DoorBird real.
    mock: process.env.DOORBIRD_MOCK === "true",

    doorbird: {
        ip: process.env.DOORBIRD_IP,
        user: process.env.DOORBIRD_USER,
        password: process.env.DOORBIRD_PASSWORD,
        // Relés que se pueden abrir. El D2101V tiene "1" y "2".
        // Al arrancar se sustituyen por los que devuelva info.cgi.
        relays: list(process.env.DOORBIRD_RELAYS, "1,2"),
        timeoutMs: 5000,
    },

    // Postgres (contenedor "db"). Se usan las mismas variables que la imagen oficial.
    db: {
        host: process.env.DB_HOST || "db",
        port: Number(process.env.DB_PORT) || 5432,
        database: process.env.POSTGRES_DB,
        user: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
    },

    // Escuchar el timbre con monitor.cgi (no hace falta configurar el DoorBird).
    monitor: process.env.DOORBIRD_MONITOR !== "false",

    // Token que debe enviar la tablet (cabecera Authorization: Bearer
    // o ?token=). Si está vacío, la API queda abierta (solo para pruebas).
    accessToken: process.env.ACCESS_TOKEN || "",

    // Token que el DoorBird añade a sus llamadas HTTP
    // (http://SERVIDOR/api/doorbird/event/doorbell?token=...).
    doorbirdEventToken: process.env.DOORBIRD_EVENT_TOKEN || "",

    // Tras abrir la puerta exterior, el botón de la interior parpadea durante
    // este tiempo (lo que tarda la visita en llegar a la segunda puerta).
    interiorBlinkSeconds: Number(process.env.INTERIOR_BLINK_SECONDS) || 90,

    // Tiempo mínimo entre dos aperturas del mismo relé.
    openDoorCooldownMs: 2000,
    // Tiempo mínimo entre dos avisos del mismo tipo de evento.
    eventCooldownMs: 3000,
};

module.exports = config;
