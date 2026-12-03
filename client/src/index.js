import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/App.scss";
import App from "./App";
import { BrowserRouter } from "react-router-dom";
import { DoorBellProvider } from "./features/doorbird/context/DoorBellContext";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
    <React.StrictMode>
        <BrowserRouter>
            <DoorBellProvider>
                <App />
            </DoorBellProvider>
        </BrowserRouter>
    </React.StrictMode>
);
