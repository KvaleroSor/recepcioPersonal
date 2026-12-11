/**
 * Base de datos Postgres (contenedor "db" del docker-compose).
 *
 * - Al arrancar aplica las migraciones pendientes de server/db/migrations.
 * - Si la base de datos no está disponible, la app sigue funcionando
 *   (puertas, timbre, vídeo) y solo se pierde el registro del historial.
 *   Se reintenta la conexión en segundo plano.
 */
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const config = require("./config");

const MIGRATIONS_DIR = path.join(__dirname, "..", "db", "migrations");
const RETRY_MS = 15000;

let pool = null;
let ready = false;

function isEnabled() {
    return Boolean(config.db.database && config.db.user);
}

async function migrate(client) {
    await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            nombre      TEXT PRIMARY KEY,
            aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
    const { rows } = await client.query("SELECT nombre FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.nombre));
    const files = fs
        .readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith(".sql"))
        .sort();

    for (const file of files) {
        if (applied.has(file)) continue;
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
        console.log(`[bbdd] Aplicando migración ${file}`);
        await client.query("BEGIN");
        try {
            await client.query(sql);
            await client.query("INSERT INTO schema_migrations (nombre) VALUES ($1)", [file]);
            await client.query("COMMIT");
        } catch (err) {
            await client.query("ROLLBACK");
            throw new Error(`Migración ${file} fallida: ${err.message}`);
        }
    }
}

async function init() {
    if (!isEnabled()) {
        console.warn("[bbdd] Sin configurar (POSTGRES_DB / POSTGRES_USER). No se guardará historial.");
        return;
    }
    if (!pool) {
        pool = new Pool({ ...config.db, max: 5, connectionTimeoutMillis: 5000 });
        pool.on("error", (err) => console.error("[bbdd] Error en la conexión:", err.message));
    }
    try {
        const client = await pool.connect();
        try {
            await migrate(client);
        } finally {
            client.release();
        }
        ready = true;
        console.log(`[bbdd] Conectada a ${config.db.host}/${config.db.database} ✅`);
    } catch (err) {
        ready = false;
        console.error(`[bbdd] No disponible (${err.message}). Reintento en ${RETRY_MS / 1000}s`);
        setTimeout(init, RETRY_MS);
    }
}

/** Ejecuta una consulta. Lanza error si la base de datos no está lista. */
async function query(text, params) {
    if (!ready) throw new Error("Base de datos no disponible");
    return pool.query(text, params);
}

/**
 * Para registros "de historial": si falla, se anota en el log y se sigue.
 * Nunca debe impedir abrir una puerta o avisar del timbre.
 */
function record(text, params) {
    if (!ready) return;
    pool.query(text, params).catch((err) =>
        console.error("[bbdd] No se pudo guardar el registro:", err.message)
    );
}

const status = () => ({ enabled: isEnabled(), ready });

module.exports = { init, query, record, status };
