import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { websocketUrl } from "../../../config/api";

/**
 * Una única conexión WebSocket para toda la app (antes cada botón abría la suya).
 * Se reconecta sola si se cae (tablet que pierde la WiFi, servidor reiniciado...).
 */

// Si nadie atiende, el aviso del timbre se apaga solo pasado este tiempo.
const RING_TIMEOUT_MS = 2 * 60 * 1000;
const MAX_RETRY_MS = 15000;

const DoorBellContext = createContext(null);

export const DoorBellProvider = ({ children }) => {
    const [connected, setConnected] = useState(false);
    const [doorbird, setDoorbird] = useState(null);
    const [ringingSince, setRingingSince] = useState(null);
    const [lastEvent, setLastEvent] = useState(null);
    const ringTimer = useRef(null);

    const stopRinging = useCallback(() => {
        clearTimeout(ringTimer.current);
        setRingingSince(null);
    }, []);

    const startRinging = useCallback((at) => {
        clearTimeout(ringTimer.current);
        setRingingSince(at || new Date().toISOString());
        ringTimer.current = setTimeout(() => setRingingSince(null), RING_TIMEOUT_MS);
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
                        // Al abrir la puerta exterior, el aviso del timbre se apaga en todas las pantallas.
                        if (message.relay === "1") stopRinging();
                        break;
                    case "status":
                        setDoorbird(message.doorbird);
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
            if (ws) ws.close();
        };
    }, [startRinging, stopRinging]);

    const value = {
        connected,
        doorbird,
        doorbirdOnline: Boolean(doorbird && doorbird.online),
        isRinging: Boolean(ringingSince),
        ringingSince,
        lastEvent,
        stopRinging,
    };

    return <DoorBellContext.Provider value={value}>{children}</DoorBellContext.Provider>;
};

export const useDoorBell = () => {
    const context = useContext(DoorBellContext);
    if (!context) throw new Error("useDoorBell debe usarse dentro de <DoorBellProvider>");
    return context;
};
