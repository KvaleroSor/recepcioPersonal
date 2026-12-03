import React from "react";
import DoorButton from "./DoorButton";
import { useDoorBell } from "../context/DoorBellContext";
import { ReactComponent as IconPuertaExt } from "./../../../icons/iconPuertaExt.svg";

// Relé 1 del D2101V: puerta de la calle. Parpadea cuando llaman al timbre.
const DoorBirdOutDoor = () => {
    const { isRinging, stopRinging } = useDoorBell();
    return (
        <DoorButton
            relay="1"
            label="ABRIR PUERTA EXTERIOR"
            Icon={IconPuertaExt}
            ringing={isRinging}
            onOpened={stopRinging}
        />
    );
};

export default DoorBirdOutDoor;
