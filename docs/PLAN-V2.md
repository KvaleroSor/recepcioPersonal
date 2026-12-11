# Recepción Personal 2.0: plan

Equipo: DoorBird **D2101V** (firmware 000154, relés 1 y 2). Servidor Windows con Docker en la red interna. Lo usa desde una tablet una persona con discapacidad intelectual, así que la accesibilidad cognitiva es un requisito y no un extra.

## Fase 1: funcionar bien en la red ✅ (esta PR)

- Un solo punto de entrada (Nginx del contenedor `web`) para la app, `/api` y el WebSocket `/api/ws`.
- Arreglados los fallos de la v1 al desplegar: rutas `/api/api`, WebSocket a `localhost:3001`, puerto 3001/5001, Nginx sin soporte de WebSocket.
- Un único WebSocket compartido por toda la app, con reconexión y heartbeat.
- Vídeo: el D2101V solo admite **un flujo simultáneo**; el servidor mantiene una conexión y la reparte entre todas las pantallas.
- Seguridad: token de la tablet, token en las llamadas del DoorBird, relés validados y antirrebote al abrir.
- Estado del DoorBird (`/api/health` y aviso en pantalla si no responde).
- Limpieza: copia `recepcionpersonal-backu/`, json-server, UDP, Vercel Analytics y archivos vacíos.

## Fase 2: base de datos propia (Postgres en el Docker del servidor)

Preparación ✅ (rama `v2-db`):
- Contenedor `db` (Postgres 16) con volumen persistente. No se publica fuera de Docker.
- Migraciones SQL automáticas al arrancar (`server/db/migrations`).
- Ya se guarda el historial del timbre, del movimiento y de las aperturas de puerta. Si la base de datos falla, la app sigue funcionando.
- Script de migración desde Firestore preparado, en modo simulación por defecto (`tools/migracion-firestore`).

Pendiente (cuando se decida):
- Endpoints de la API para comerciales, paquetería y personal, y cambiar la app para usarlos en lugar de Firebase.
- Migración definitiva y retirada de Firebase y Vercel.

## Fase 3: interfaz accesible

- Lectura fácil: botones grandes con pictograma, color y una o dos palabras, y siempre la misma pantalla.
- Aviso de timbre a pantalla completa con sonido, foto y dos opciones (abrir o cerrar).
- Confirmaciones que desaparecen solas y modo kiosko.
- Arreglos de estilo pendientes. Validar con la persona usuaria.

## Fase 4: extras del D2101V

- Historial con fotos de quien llama, aviso por movimiento, registro de accesos RFID y pantalla de métricas.

## Fase 5: recepción de paquetería con código de barras (idea)

- El lector RFID del DoorBird (125 kHz) sirve para tarjetas y llaveros de acceso, no para paquetes.
- Para paquetes: lector de códigos de barras (USB o Bluetooth en la tablet, o la cámara de la tablet) → la app registra la entrega → el servidor marca el material como **recibido en el ERP (EISI)**.
- Pendiente: saber qué ofrece EISI para integrarlo (API, base de datos, importación de ficheros...).
