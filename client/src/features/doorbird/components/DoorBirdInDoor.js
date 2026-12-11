import React from "react";
import DoorButton from "./DoorButton";
import { useDoorBell } from "../context/DoorBellContext";
import { ReactComponent as IconPuerta } from "./../../../icons/iconPuerta.svg";

// Relé 2 del D2101V: puerta interior.
// Parpadea después de abrir la exterior, hasta abrirla o pasado el tiempo configurado.
const DoorBirdInDoor = () => {
    const { isInteriorPending, stopInterior } = useDoorBell();
    return (
        <DoorButton
            relay="2"
            label="ABRIR PUERTA INTERIOR"
            Icon={IconPuerta}
            ringing={isInteriorPending}
            onOpened={stopInterior}
        />
    );
};

export default DoorBirdInDoor;
