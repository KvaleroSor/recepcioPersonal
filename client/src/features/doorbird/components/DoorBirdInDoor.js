import React from "react";
import DoorButton from "./DoorButton";
import { ReactComponent as IconPuerta } from "./../../../icons/iconPuerta.svg";

// Relé 2 del D2101V: puerta interior.
const DoorBirdInDoor = () => (
    <DoorButton relay="2" label="ABRIR PUERTA INTERIOR" Icon={IconPuerta} />
);

export default DoorBirdInDoor;
