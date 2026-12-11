import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { websocketUrl } from "../../../config/api";

/**
 * Una única conexión WebSocket para toda la app (antes cada botón abría la suya).
 * Se reconecta sola si se cae (tablet que pierde la WiFi, servidor reiniciado...).
 *
 * Flujo de una visita:
 *   1. Llaman al timbre           -> parpadea "ABRIR PUERTA EXTERIOR".
 *   2. Se abre la puerta exterior  -> deja de parpadear y empieza a parpadear
 *                                     "ABRIR PUERTA INTERIOR".
 *   3. Se abre la puerta interior, o pasa el tiempo configurado (la visita
 *      espera fuera, p. ej. un comercial)  -> deja de parpadear.
 * Como las aperturas se avisan a todas las pantallas, todas se sincronizan.
 */

// Si nadie atiende, el aviso del timbre se apaga solo pasado este tiempo.
const RING_TIMEOUT_MS = 2 * 60 * 1000;
// Valor por defecto; el servidor envía el configurado (INTERIOR_BLINK_SECONDS).
const DEFAULT_INTERIOR_BLINK_SECONDS = 90;
const MAX_RETRY_MS = 15000;

const DoorBellContext = createContext(null);

export const DoorBellProvider = ({ children }) => {
    const [connected, setConnected] = useState(false);
    const [doorbird, setDoorbird] = useState(null);
    const [ringingSince, setRingingSince] = useState(null);
    const [interiorSince, setInteriorSince] = useState(null);
    const [lastEvent, setLastEvent] = useState(null);
    const ringTimer = useRef(null);
    const interiorTimer = useRef(null);
    const interiorBlinkMs = useRef(DEFAULT_INTERIOR_BLINK_SECONDS * 1000);

    const stopRinging = useCallback(() => {
        clearTimeout(ringTimer.current);
        setRingingSince(null);
    }, []);

    const startRinging = useCallback((at) => {
        clearTimeout(ringTimer.current);
        setRingingSince(at || new Date().toISOString());
        ringTimer.current = setTimeout(() => setRingingSince(null), RING_TIMEOUT_MS);
    }, []);

    const stopInterior = useCallback(() => {
        clearTimeout(interiorTimer.current);
        setInteriorSince(null);
    }, []);

    const startInterior = useCallback((at) => {
        clearTimeout(interiorTimer.current);
        setInteriorSince(at || new Date().toISOString());
        interiorTimer.current = setTimeout(() => setInteriorSince(null), interiorBlinkMs.current);
    }, []);

    useEffect(() => {
        let ws = null;
        let retryTimer = null;
        let retryMs = 1000;
        let closedByUs = false;

        const connect = () => {
            ws = new WebSocket(websocketUrl());

            ws.onopen = () => {
                retryMs = 1000;
                setConnected(true);
            };

            ws.onmessage = (event) => {
                let message;
                try {
                    message = JSON.parse(event.data);
                } catch (error) {
                    return;
                }
                setLastEvent(message);
                switch (message.type) {
                    case "doorbell":
                        startRinging(message.at);
                        break;
                    case "door-opened":
                        if (message.relay === "1") {
                            // Puerta exterior abierta: ahora toca la interior.
                            stopRinging();
                            startInterior(message.at);
                        } else if (message.relay === "2") {
                            stopInterior();
                        }
                        break;
                    case "status":
                        setDoorbird(message.doorbird);
                        if (message.ui && message.ui.interiorBlinkSeconds) {
                            interiorBlinkMs.current = message.ui.interiorBlinkSeconds * 1000;
                        }
                        break;
                    default:
                        break;
                }
            };

            ws.onclose = () => {
                setConnected(false);
                if (closedByUs) return;
                retryTimer = setTimeout(connect, retryMs);
                retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
            };

            ws.onerror = () => ws.close();
        };

        connect();
        return () => {
            closedByUs = true;
            clearTimeout(retryTimer);
            clearTimeout(ringTimer.current);
            clearTimeout(interiorTimer.current);
            if (ws) ws.close();
        };
    }, [startRinging, stopRinging, startInterior, stopInterior]);

    const value = {
        connected,
        doorbird,
        doorbirdOnline: Boolean(doorbird && doorbird.online),
        isRinging: Boolean(ringingSince),
        ringingSince,
        isInteriorPending: Boolean(interiorSince),
        lastEvent,
        stopRinging,
        stopInterior,
    };

    return <DoorBellContext.Provider value={value}>{children}</DoorBellContext.Provider>;
};

export const useDoorBell = () => {
    const context = useContext(DoorBellContext);
    if (!context) throw new Error("useDoorBell debe usarse dentro de <DoorBellProvider>");
    return context;
};
