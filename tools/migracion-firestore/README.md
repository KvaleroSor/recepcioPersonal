# Migración Firestore → Postgres

Copia los datos de Firebase (personal, visitas de comerciales y entregas de paquetería) a la base de datos Postgres del servidor.

- **Firestore no se toca:** solo se lee.
- **Por defecto no escribe nada:** solo hace una copia de seguridad en JSON y muestra un resumen.
- **Se puede repetir:** cada registro se identifica por su id de Firestore, así que volver a ejecutarla actualiza y no duplica.

> ⚠️ Mientras la app siga guardando en Firebase, cada migración es una "foto" de ese momento. La migración definitiva se hace justo al cambiar la app a Postgres.

## 1. Clave de Firebase (una vez)

Firebase → ⚙️ *Configuración del proyecto* → **Cuentas de servicio** → **Generar nueva clave privada**.

Guarda el archivo descargado aquí, con el nombre `clave-firebase.json`:

```
tools\migracion-firestore\clave-firebase.json
```

Está en `.gitignore`: nunca se sube al repo. Da acceso total a Firebase, así que no la compartas, y bórrala cuando termine la migración.

## 2. Simular (no escribe nada)

Desde la carpeta raíz del proyecto, con los contenedores en marcha:

```powershell
docker run --rm -it --network recepcion-net --env-file server\.env `
  -v "${PWD}\tools\migracion-firestore:/app" -w /app node:20-alpine `
  sh -c "npm ci --omit=dev --no-audit --no-fund && node migrar.js"
```

Muestra cuántos registros hay en cada colección y deja una copia en `tools\migracion-firestore\export\`.

## 3. Migrar de verdad

El mismo comando, cambiando el final por `node migrar.js --ejecutar`. Al terminar muestra los totales en Postgres, que deben coincidir con los de la simulación.

## Correspondencia de datos

| Firestore | Postgres |
|---|---|
| `personalImasd` | `personal` |
| `comerciales` | `visitas_comerciales` (+ `personal_id` si se identificó a la persona) |
| `repartidores` | `entregas_paqueteria` (`uso`: empresa o personal) |

Cada fila guarda además el documento original completo en `datos_originales`.
