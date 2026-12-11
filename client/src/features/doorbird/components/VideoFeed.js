import React, { useEffect, useRef, useState } from "react";
import { websocketUrl } from "../../../config/api";
import { useDoorBell } from "../context/DoorBellContext";
import "./../../../styles/App.scss";

const RETRY_MS = 3000;
// Si en este tiempo no llega ningún fotograma, se considera que el vídeo se ha cortado.
const STALL_MS = 8000;

/**
 * Vídeo en directo por WebSocket (/api/video/ws): cada mensaje es una foto JPEG.
 *
 * Antes era un <img> con una conexión HTTP abierta para siempre. El navegador
 * solo permite 6 conexiones HTTP por servidor, así que con varias ventanas de la
 * app abiertas no quedaban conexiones libres y el botón de abrir la puerta se
 * quedaba en "ABRIENDO…". Los WebSocket no cuentan para ese límite.
 */
const VideoFeed = () => {
    const { doorbirdOnline, connected } = useDoorBell();
    const imgRef = useRef(null);
    const [hasFrame, setHasFrame] = useState(false);

    useEffect(() => {
        if (!connected || !doorbirdOnline) {
            setHasFrame(false);
            return undefined;
        }

        let ws = null;
        let retryTimer = null;
        let stallTimer = null;
        let currentUrl = null;
        let closedByUs = false;

        const resetStall = () => {
            clearTimeout(stallTimer);
            stallTimer = setTimeout(() => {
                setHasFrame(false);
                if (ws) ws.close(); // provoca la reconexión
            }, STALL_MS);
        };

        const connect = () => {
            ws = new WebSocket(websocketUrl("/video/ws"));
            ws.binaryType = "blob";
            ws.onopen = resetStall;
            ws.onmessage = (event) => {
                if (!(event.data instanceof Blob) || !imgRef.current) return;
                const url = URL.createObjectURL(event.data);
                const previous = currentUrl;
                currentUrl = url;
                imgRef.current.src = url;
                if (previous) URL.revokeObjectURL(previous);
                setHasFrame(true);
                resetStall();
            };
            ws.onclose = () => {
                clearTimeout(stallTimer);
                setHasFrame(false);
                if (!closedByUs) retryTimer = setTimeout(connect, RETRY_MS);
            };
            ws.onerror = () => ws.close();
        };

        connect();
        return () => {
            closedByUs = true;
            clearTimeout(retryTimer);
            clearTimeout(stallTimer);
            if (ws) ws.close();
            if (currentUrl) URL.revokeObjectURL(currentUrl);
        };
    }, [connected, doorbirdOnline]);

    let message = "Conectando con la cámara…";
    if (!connected) message = "Sin conexión con el servidor. Reintentando…";
    else if (!doorbirdOnline) message = "El videoportero no responde. Reintentando…";

    return (
        <div className="doorbird-video-container">
            <img
                ref={imgRef}
                alt="Vídeo en directo de la puerta"
                className="doorbird-video-feed"
                style={{ display: hasFrame ? undefined : "none" }}
            />
            {!hasFrame && (
                <div className="video-placeholder">
                    <p>{message}</p>
                </div>
            )}
        </div>
    );
};

export default VideoFeed;
