/**
 * Migración Firestore -> Postgres (PREPARADA, NO SE EJECUTA SOLA).
 *
 * Por defecto NO escribe nada en Postgres:
 *   node migrar.js              -> lee Firestore, guarda una copia en ./export/
 *                                  y muestra un resumen de lo que migraría.
 *   node migrar.js --ejecutar   -> además escribe en Postgres.
 *
 * Se puede repetir sin duplicar: cada registro se identifica por su id de
 * Firestore (firestore_id) y se actualiza si ya existe.
 * Firestore NO se modifica nunca: solo se lee.
 *
 * Ver README.md de esta carpeta para ejecutarlo con Docker.
 */
const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");
const { Client } = require("pg");

const EJECUTAR = process.argv.includes("--ejecutar");
const CLAVE = process.env.FIREBASE_CLAVE || path.join(__dirname, "clave-firebase.json");
const EXPORT_DIR = path.join(__dirname, "export");

// --- Conversión de valores de Firestore -------------------------------------
function aFecha(valor) {
    if (!valor) return null;
    if (typeof valor.toDate === "function") return valor.toDate();
    if (valor._seconds !== undefined) return new Date(valor._seconds * 1000);
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
}

function aJson(datos) {
    return JSON.parse(
        JSON.stringify(datos, (k, v) =>
            v && typeof v.toDate === "function" ? v.toDate().toISOString() : v
        )
    );
}

const texto = (v) => (v === undefined || v === null ? null : String(v).trim() || null);

function usoPaquete(d) {
    if (d.tipoUsoEmpresa) return "empresa";
    if (d.tipoUsoPersonal) return "personal";
    return null;
}

// --- Lectura de Firestore ----------------------------------------------------
async function leerColeccion(db, nombre) {
    const snap = await db.collection(nombre).get();
    return snap.docs.map((doc) => ({ id: doc.id, datos: doc.data() }));
}

// --- Escritura en Postgres ---------------------------------------------------
async function migrarPersonal(pg, docs) {
    for (const { id, datos } of docs) {
        await pg.query(
            `INSERT INTO personal (id, nombre, telefono)
             VALUES ($1, $2, $3)
             ON CONFLICT (id) DO UPDATE
               SET nombre = EXCLUDED.nombre, telefono = EXCLUDED.telefono, actualizado_en = now()`,
            [id, texto(datos.nombre) || "(sin nombre)", texto(datos.telefono)]
        );
    }
}

async function migrarComerciales(pg, docs) {
    for (const { id, datos } of docs) {
        const personalId = datos.personaImasdData?.id != null ? String(datos.personaImasdData.id) : null;
        await pg.query(
            `INSERT INTO visitas_comerciales
               (firestore_id, nombre, empresa, persona_imasd, personal_id, fecha, datos_originales)
             VALUES ($1, $2, $3, $4,
                     (SELECT id FROM personal WHERE id = $5),
                     COALESCE($6::timestamptz, now()), $7)
             ON CONFLICT (firestore_id) DO UPDATE
               SET nombre = EXCLUDED.nombre, empresa = EXCLUDED.empresa,
                   persona_imasd = EXCLUDED.persona_imasd, personal_id = EXCLUDED.personal_id,
                   fecha = CASE WHEN $6::timestamptz IS NULL THEN visitas_comerciales.fecha ELSE EXCLUDED.fecha END,
                   datos_originales = EXCLUDED.datos_originales`,
            [
                id,
                texto(datos.nombre) || "(sin nombre)",
                texto(datos.empresa),
                texto(datos.personaImasd),
                personalId,
                aFecha(datos.fecha),
                aJson(datos),
            ]
        );
    }
}

async function migrarPaqueteria(pg, docs) {
    for (const { id, datos } of docs) {
        await pg.query(
            `INSERT INTO entregas_paqueteria (firestore_id, repartidor, uso, fecha, datos_originales)
             VALUES ($1, $2, $3, COALESCE($4::timestamptz, now()), $5)
             ON CONFLICT (firestore_id) DO UPDATE
               SET repartidor = EXCLUDED.repartidor, uso = EXCLUDED.uso,
                   fecha = CASE WHEN $4::timestamptz IS NULL THEN entregas_paqueteria.fecha ELSE EXCLUDED.fecha END,
                   datos_originales = EXCLUDED.datos_originales`,
            [id, texto(datos.nombre) || "(desconocido)", usoPaquete(datos), aFecha(datos.fecha), aJson(datos)]
        );
    }
}

// --- Programa -----------------------------------------------------------------
async function main() {
    if (!fs.existsSync(CLAVE)) {
        console.error(`❌ No encuentro la clave de Firebase en ${CLAVE}`);
        console.error("   Descárgala en Firebase > Configuración del proyecto > Cuentas de servicio.");
        process.exit(1);
    }
    admin.initializeApp({ credential: admin.credential.cert(require(CLAVE)) });
    const firestore = admin.firestore();

    console.log("📥 Leyendo Firestore (solo lectura)...");
    const colecciones = {
        personalImasd: await leerColeccion(firestore, "personalImasd"),
        comerciales: await leerColeccion(firestore, "comerciales"),
        repartidores: await leerColeccion(firestore, "repartidores"),
    };

    // Copia de seguridad en JSON, pase lo que pase después.
    fs.mkdirSync(EXPORT_DIR, { recursive: true });
    const sello = new Date().toISOString().replace(/[:.]/g, "-");
    for (const [nombre, docs] of Object.entries(colecciones)) {
        const archivo = path.join(EXPORT_DIR, `${nombre}-${sello}.json`);
        fs.writeFileSync(archivo, JSON.stringify(docs.map((d) => ({ id: d.id, ...aJson(d.datos) })), null, 2));
    }
    console.log(`💾 Copia guardada en ${EXPORT_DIR}`);

    console.log("\n📊 Resumen:");
    console.log(`   Personal I+D:         ${colecciones.personalImasd.length}`);
    console.log(`   Visitas comerciales:  ${colecciones.comerciales.length}`);
    console.log(`   Entregas paquetería:  ${colecciones.repartidores.length}`);
    const sinFecha = [...colecciones.comerciales, ...colecciones.repartidores].filter((d) => !aFecha(d.datos.fecha));
    if (sinFecha.length) console.log(`   ⚠️  ${sinFecha.length} registros sin fecha (se usará la fecha de migración)`);

    if (!EJECUTAR) {
        console.log("\nℹ️  Modo simulación: no se ha escrito nada en Postgres.");
        console.log("   Para migrar de verdad: node migrar.js --ejecutar");
        process.exit(0);
    }

    const pg = new Client({
        host: process.env.DB_HOST || "db",
        port: Number(process.env.DB_PORT) || 5432,
        database: process.env.POSTGRES_DB,
        user: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
    });
    await pg.connect();
    console.log("\n📤 Escribiendo en Postgres...");
    try {
        await pg.query("BEGIN");
        await migrarPersonal(pg, colecciones.personalImasd);
        await migrarComerciales(pg, colecciones.comerciales);
        await migrarPaqueteria(pg, colecciones.repartidores);
        await pg.query("COMMIT");
    } catch (err) {
        await pg.query("ROLLBACK");
        console.error("❌ Error, no se ha guardado nada:", err.message);
        process.exit(1);
    }

    const contar = async (tabla) => (await pg.query(`SELECT count(*)::int AS n FROM ${tabla}`)).rows[0].n;
    console.log("✅ Migración completada. Totales en Postgres:");
    console.log(`   personal:             ${await contar("personal")}`);
    console.log(`   visitas_comerciales:  ${await contar("visitas_comerciales")}`);
    console.log(`   entregas_paqueteria:  ${await contar("entregas_paqueteria")}`);
    await pg.end();
}

main().catch((err) => {
    console.error("❌", err.message);
    process.exit(1);
});
