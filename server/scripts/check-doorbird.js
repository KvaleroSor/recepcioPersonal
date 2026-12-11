/**
 * Comprueba la conexión con el DoorBird usando el .env del servidor.
 * Uso: npm run check-doorbird
 */
const config = require("../src/config");
const doorbird = require("../src/doorbird");

(async () => {
    const { ip, user, password } = config.doorbird;
    if (!ip || !user || !password) {
        console.error("❌ Faltan DOORBIRD_IP, DOORBIRD_USER o DOORBIRD_PASSWORD en server/.env");
        process.exit(1);
    }
    console.log(`Conectando con http://${ip} como ${user}...`);
    try {
        const info = await doorbird.getInfo();
        console.log("✅ Conexión correcta");
        console.log(`   Modelo:   ${info.deviceType}`);
        console.log(`   Firmware: ${info.firmware}`);
        console.log(`   Relés:    ${info.relays.join(", ")}`);
    } catch (err) {
        const code = err.response?.status;
        console.error(`❌ Fallo: ${code ? `HTTP ${code}` : err.message}`);
        if (code === 401) console.error("   Usuario o contraseña incorrectos, o el usuario no tiene permiso API-Operator.");
        if (!code) console.error("   El servidor no llega a esa IP. Revisa la red y la IP del DoorBird.");
        process.exit(1);
    }
})();
