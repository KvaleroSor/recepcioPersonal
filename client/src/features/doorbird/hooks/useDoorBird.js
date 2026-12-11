import { useState, useCallback } from "react";
import { openDoor, turnLightOn } from "../services/doorBirdApi";

/**
 * Acciones sobre el DoorBird (abrir puerta, luz) con su estado de carga,
 * error y confirmación ("Puerta abierta").
 */
const FEEDBACK_MS = 4000;

export const useDoorBird = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    const run = useCallback(async (action, okMessage) => {
        setIsLoading(true);
        setError(null);
        setSuccess(null);
        try {
            await action();
            setSuccess(okMessage);
            setTimeout(() => setSuccess(null), FEEDBACK_MS);
            return true;
        } catch (err) {
            setError(err.message || "Ha ocurrido un error.");
            setTimeout(() => setError(null), FEEDBACK_MS);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, []);

    return {
        isLoading,
        error,
        success,
        openDoor: useCallback((relay) => run(() => openDoor(relay), "Puerta abierta"), [run]),
        turnLightOn: useCallback(() => run(turnLightOn, "Luz encendida"), [run]),
    };
};
