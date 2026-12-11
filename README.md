# 🚪 Recepción Personal 🚀

¡Bienvenido al futuro de la gestión de visitas! Este proyecto es tu asistente personal para una recepción moderna y eficiente. Olvídate de los cuadernos y las esperas, ¡aquí todo es digital y fluido! ✨

## 🌟 Funcionalidades

-   **Gestión de Visitas Inteligente:** Registra y organiza a tus visitantes con un par de clics. ¡Adiós al caos! 📋
-   **Notificaciones en Tiempo Real:** ¿Alguien en la puerta? ¡Te avisamos al instante! 🔔 (Gracias a nuestra integración con DoorBird y WebSockets).
-   **Interfaz de Usuario Amigable:** Diseñada para que tanto el personal de recepción como los visitantes tengan una experiencia de 10. 
-   **Seguridad y Privacidad:** Tus datos y los de tus visitas, protegidos como un tesoro. 🔒

## 🛠️ Tecnologías Usadas

Este proyecto es una sinfonía de tecnologías modernas, orquestadas para ofrecerte lo mejor:

-   **Frontend:** React - La cara bonita y funcional de nuestra aplicación.
-   **Backend:** Node.js (con Express.js) - El cerebro que maneja toda la lógica y la comunicación. 🧠
-   **Base de Datos:** Firebase Firestore - Para guardar tus datos de forma segura y escalable en la nube. ☁️
-   **Contenedores:** Docker & Docker Compose - Para que todo funcione en cualquier lugar, ¡sin complicaciones! 🐳
-   **Servidor Web/Proxy:** Nginx - El guardián que dirige el tráfico y asegura la comunicación. 🛡️

## 🧭 Versión 2.0

Pensada para funcionar **dentro de la red de la empresa** con el videoportero DoorBird D2101V:

```
Tablet ──► http://SERVIDOR (Nginx, contenedor "web")
              ├── /          app React
              ├── /api/*     servidor Node (contenedor "api") ──► DoorBird (API LAN)
              └── /api/ws    avisos en tiempo real (timbre, puertas, estado)
Servidor ◄── DoorBird monitor.cgi (escucha del timbre y del movimiento)
```

- Plan completo por fases: [`docs/PLAN-V2.md`](docs/PLAN-V2.md)
- Instalación en el servidor Windows: [`docs/DESPLIEGUE-WINDOWS.md`](docs/DESPLIEGUE-WINDOWS.md)

## 💻 Desarrollo en local

```bash
# 1. Servidor (modo simulación: no necesita el DoorBird)
cd server
cp .env.example .env        # pon DOORBIRD_MOCK=true
npm install
npm run dev                 # http://localhost:5001

# 2. App React (otra terminal)
cd client
npm install                 # necesita client/.env con las variables de Firebase
npm start                   # http://localhost:3000 (reenvía /api al servidor)
```

Para simular que llaman al timbre:

```bash
curl "http://localhost:5001/api/doorbird/event/doorbell?token=TU_DOORBIRD_EVENT_TOKEN"
```

## 🤜🏽🤛🏽 Contribuciones

Si quieres contribuir a este proyecto, no dudes en abrir un *issue* o enviar un *pull request*. 💡

---

¡Gracias por usar Recepción Personal! ¡Esperamos que te haga la vida más fácil y divertida! 🎉
