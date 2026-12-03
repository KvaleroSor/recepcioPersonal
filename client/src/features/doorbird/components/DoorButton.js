import React from "react";
import { useDoorBird } from "../hooks/useDoorBird";
import "./../../../styles/App.scss";

/**
 * Botón para abrir una puerta. Muestra "Abriendo…", "✅ Puerta abierta"
 * o el error durante unos segundos, sin ventanas que haya que cerrar.
 */
const DoorButton = ({ relay, label, Icon, ringing = false, onOpened }) => {
    const { isLoading, error, success, openDoor } = useDoorBird();

    const handleClick = async () => {
        const ok = await openDoor(relay);
        if (ok && onOpened) onOpened();
    };

    let text = label;
    if (isLoading) text = "ABRIENDO…";
    else if (success) text = "✅ PUERTA ABIERTA";
    else if (error) text = `⚠️ ${error}`;

    const classes = ["btn"];
    if (ringing) classes.push("doorbell-button", "is-ringing");
    if (success) classes.push("is-success");
    if (error) classes.push("is-error");

    return (
        <button
            className={classes.join(" ")}
            onClick={handleClick}
            disabled={isLoading}
            aria-live="polite"
        >
            <div className="container-elements_buttons">
                <p>{text}</p>
                <div className="container-elements_img">
                    <Icon className="iconsForm iconsForm_buttons" />
                </div>
            </div>
        </button>
    );
};

export default DoorButton;
