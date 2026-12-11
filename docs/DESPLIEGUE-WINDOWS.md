# Despliegue en el servidor Windows

Guía para instalar Recepción Personal v2 en el Windows de la oficina con Docker Desktop.

## 1. Requisitos de red (una sola vez)

Pide al informático o configura en el router:

| Equipo | Qué hacer |
|---|---|
| DoorBird D2101V | Reserva DHCP (IP fija). Su MAC empieza por `1C:CA:E3` |
| Servidor Windows | Reserva DHCP (IP fija) |
| Tablet | Misma red que el servidor (no la WiFi de invitados) |

En esta guía usamos de ejemplo `DoorBird = 192.168.0.166` y `Servidor = 192.168.0.50`.

## 2. Docker Desktop

1. Instala Docker Desktop (motor WSL2).
2. En *Settings → General* activa **Start Docker Desktop when you sign in to your computer**.
3. Docker Desktop solo arranca cuando alguien inicia sesión en Windows. Configura el inicio de sesión automático del usuario del servidor, o acuérdate de iniciar sesión después de cada reinicio.

## 3. Firewall de Windows

En PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName "Recepcion Personal (HTTP)" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow -Profile Domain,Private
```

Si el puerto 80 está ocupado, usa otro (por ejemplo 8080): ábrelo en el firewall y crea un archivo `.env` en la raíz del proyecto con `HTTP_PORT=8080`.

## 4. Configuración

```powershell
git clone https://github.com/KvaleroSor/recepcioPersonal.git
cd recepcioPersonal
copy server\.env.example server\.env
notepad server\.env
```

- `DOORBIRD_IP`, `DOORBIRD_USER`, `DOORBIRD_PASSWORD`: usuario del DoorBird con permiso **API-Operator**.
- `ACCESS_TOKEN` y `DOORBIRD_EVENT_TOKEN`: genera dos valores distintos con
  ```powershell
  [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
  ```

Hasta la fase 2 (migración a Neon), la app sigue usando Firebase: deja también tu `client\.env` con las variables `REACT_APP_*` de Firebase.

## 5. Arrancar

```powershell
docker compose up -d --build
docker compose ps                      # los dos contenedores en "running (healthy)"
docker compose logs -f api             # ver qué pasa (Ctrl+C para salir)
docker compose exec api npm run check-doorbird   # prueba la conexión con el DoorBird
```

Comprobación rápida desde cualquier PC: `http://192.168.0.50/api/health` debe mostrar `"online": true` y `"DoorBird D2101V"`.

Para actualizar a una versión nueva:

```powershell
git pull
docker compose up -d --build
```

## 6. Aviso del timbre

**No hay que configurar nada en el DoorBird.** El servidor se conecta solo al DoorBird (`monitor.cgi` de su API) y se entera de cada llamada al timbre y de cada movimiento. Las notificaciones push al móvil y las HTTP(S) Calls que ya tengáis siguen funcionando igual.

En `docker compose logs -f api` debe aparecer `[monitor] Escuchando timbre y movimiento del DoorBird`, y al llamar, `[evento] doorbell (monitor)`.

Alternativa (opcional): si algún día se prefiere que sea el DoorBird quien avise, se puede añadir un HTTP(S) Call a `http://IP_SERVIDOR/api/doorbird/event/doorbell?token=DOORBIRD_EVENT_TOKEN` y poner `DOORBIRD_MONITOR=false` en el `.env`. Si están los dos activos, la app solo avisa una vez.

## 6b. Flujo de los botones de puerta

1. Llaman al timbre → parpadea **ABRIR PUERTA EXTERIOR** (hasta abrirla, o 2 minutos).
2. Se abre la exterior → parpadea **ABRIR PUERTA INTERIOR** durante `INTERIOR_BLINK_SECONDS` (90 s por defecto), o hasta abrirla. Si es un comercial que espera fuera, deja de parpadear solo.

Para cambiar el tiempo, edita `INTERIOR_BLINK_SECONDS` en `server\.env` y ejecuta `docker compose up -d`. No hace falta recompilar.

## 7. La tablet

1. Abre **una vez** `http://192.168.0.50/?token=ACCESS_TOKEN`. La app guarda el token y lo quita de la barra de direcciones.
2. Recomendado: navegador en modo kiosko (por ejemplo, Fully Kiosk Browser en Android) con esa misma URL de inicio, pantalla siempre encendida y bloqueo para salir de la app.
3. Si se borran los datos del navegador, repite el paso 1.

## Problemas frecuentes

| Síntoma | Causa probable |
|---|---|
| "Sin conexión con el servidor" | Docker parado, firewall o tablet en otra red |
| "El videoportero no responde" | IP del DoorBird cambiada o credenciales mal. Ejecuta `check-doorbird` |
| El timbre no avisa | La URL de *HTTP(S) Calls* apunta a otra IP o el token no coincide (mira `docker compose logs api`) |
| Botones dan "Dispositivo no autorizado" | Falta autorizar la tablet (paso 7.1) |
