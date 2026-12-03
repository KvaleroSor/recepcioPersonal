import React, { useEffect, useState } from "react";
import { getLiveImageURL } from "../services/doorBirdApi";
import { useDoorBell } from "../context/DoorBellContext";
import "./../../../styles/App.scss";

const RETRY_MS = 5000;

/**
 * Vídeo en directo. Si se corta, vuelve a intentarlo solo cada pocos segundos.
 */
const VideoFeed = () => {
    const { doorbirdOnline, connected } = useDoorBell();
    const [attempt, setAttempt] = useState(0);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!failed) return undefined;
        const timer = setTimeout(() => {
            setFailed(false);
            setAttempt((n) => n + 1);
        }, RETRY_MS);
        return () => clearTimeout(timer);
    }, [failed]);

    // Cuando el videoportero vuelve a estar en línea, reintentamos al momento.
    useEffect(() => {
        if (doorbirdOnline) {
            setFailed(false);
            setAttempt((n) => n + 1);
        }
    }, [doorbirdOnline]);

    let message = "Conectando con la cámara…";
    if (!connected) message = "Sin conexión con el servidor. Reintentando…";
    else if (!doorbirdOnline) message = "El videoportero no responde. Reintentando…";

    const showVideo = connected && doorbirdOnline && !failed;

    return (
        <div className="doorbird-video-container">
            {showVideo ? (
                <img
                    key={attempt}
                    src={`${getLiveImageURL()}${getLiveImageURL().includes("?") ? "&" : "?"}n=${attempt}`}
                    alt="Vídeo en directo de la puerta"
                    className="doorbird-video-feed"
                    onError={() => setFailed(true)}
                />
            ) : (
                <div className="video-placeholder">
                    <p>{message}</p>
                </div>
            )}
        </div>
    );
};

export default VideoFeed;
