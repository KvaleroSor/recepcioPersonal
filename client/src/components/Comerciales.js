import React, { useState } from "react";
import PopupFromLibrary from "reactjs-popup";
import Popup from "./Popup";
import { ReactComponent as IconPersona } from "./../icons/iconPersona.svg";
import { ReactComponent as IconEmpresa } from "./../icons/iconEmpresa.svg";
import { ReactComponent as IconRegistrar } from "./../icons/iconRegistrar.svg";
import { ReactComponent as IconTrabajador } from "./../icons/iconTrabajador.svg";
import setDataBBDDComercial from "../db/setDataBBDDComercial";
import { useNavigate } from "react-router-dom";
import { getDataBBDDPersonalImasd } from "../db/getDataBBDDPersonalImasd";
import { buscarPersona } from "../utils/buscarPersona";

const Comerciales = () => {
    const navigate = useNavigate();

    const getInitialState = () => ({
        nombre: "",
        empresa: "",
        personaImasd: "",
    });

    const [values, setValues] = useState(getInitialState());
    const [showPopup, setShowPopup] = useState(false);
    const [submittedData, setSubmittedData] = useState(null);
    // Si el nombre escrito encaja con varias personas, se pregunta cuál.
    const [candidatas, setCandidatas] = useState([]);

    const registrar = async (persona) => {
        try {
            const visita = {
                ...values,
                // Guardamos a quién se ha identificado, no solo lo que se escribió.
                personaImasdData: { id: persona.id, nombre: persona.nombre },
            };
            await setDataBBDDComercial(visita);
            setCandidatas([]);
            setSubmittedData({ ...values, personaImasdData: persona });
            setShowPopup(true);
        } catch (error) {
            console.error("Error en el proceso de registro:", error);
            alert("Ha ocurrido un error inesperado. Por favor, inténtalo de nuevo.");
        }
    };

    const handleSubmit = async (evt) => {
        evt.preventDefault();

        if (!values.nombre || !values.empresa || !values.personaImasd) {
            alert("Por favor, rellena todos los campos");
            return;
        }

        try {
            const personalImasdBBDD = await getDataBBDDPersonalImasd();
            if (!personalImasdBBDD || personalImasdBBDD.length === 0) {
                alert("Error al cargar los datos del personal de I+D.");
                return;
            }

            const resultado = buscarPersona(values.personaImasd, personalImasdBBDD);

            if (resultado.estado === "encontrada") {
                await registrar(resultado.persona);
            } else if (resultado.estado === "varias") {
                setCandidatas(resultado.candidatas);
            } else {
                setCandidatas([]);
                alert(
                    "No se ha encontrado a la persona especificada. Por favor, revisa el nombre."
                );
            }
        } catch (error) {
            console.error("Error en el proceso de registro:", error);
            alert(
                "Ha ocurrido un error inesperado. Por favor, inténtalo de nuevo."
            );
        }
    };

    const handleChange = (evt) => {
        const { name, value } = evt.target;
        setValues({ ...values, [name]: value });
        if (name === "personaImasd") setCandidatas([]);
    };

    const handleClosePopup = () => {
        setShowPopup(false);
        setValues(getInitialState());
        navigate("/");
    };

    return (
        <div className="container-form_comerciales">
            <form onSubmit={handleSubmit}>
                <label htmlFor="nombre">
                    {/* <img src={iconPersona} className="iconsForm" /> */}
                    <IconPersona className="iconsForm" />
                    {/* <HugeiconsIcon icon={AddTeamIcon} /> */}
                    <p>NOMBRE</p>
                </label>
                <input
                    id="nombre"                    
                    name="nombre"
                    type="text"
                    autoComplete="off"
                    placeholder="Tu nombre"
                    value={values.nombre}
                    onChange={handleChange}
                />

                <label htmlFor="empresa">
                    <IconEmpresa className="iconsForm" />
                    <p>EMPRESA</p>
                </label>
                <input
                    id="empresa"                    
                    name="empresa"
                    type="text"
                    autoComplete="off"
                    placeholder="Nombre de la empresa"
                    value={values.empresa}
                    onChange={handleChange}
                />

                <label htmlFor="personaImasd">
                    <IconTrabajador className="iconsForm" />
                    <p>PERSONA IMASD A LA QUE BUSCA</p>
                </label>
                <input
                    id="personaImasd"                    
                    name="personaImasd"
                    type="text"
                    autoComplete="off"
                    placeholder="Nombre y apellido"
                    value={values.personaImasd}
                    onChange={handleChange}
                />

                {candidatas.length > 0 && (
                    <div className="candidatas-imasd" role="group" aria-label="¿A quién buscas?">
                        <p>¿A QUIÉN BUSCAS?</p>
                        {candidatas.map((persona) => (
                            <button
                                key={persona.id}
                                type="button"
                                className="candidata-imasd"
                                onClick={() => registrar(persona)}
                            >
                                {persona.nombre}
                            </button>
                        ))}
                    </div>
                )}

                <button type="submit" className="button-registro">
                    <IconRegistrar className="iconsForm" />
                    <p>REGISTRAR</p>
                </button>
            </form>

            <PopupFromLibrary
                open={showPopup}
                modal
                nested
                closeOnDocumentClick={false}
                onClose={handleClosePopup}
            >
                {(close) => (
                    <Popup
                        data={submittedData}
                        tipo="comercial"
                        onCloseRequest={close}
                    />
                )}
            </PopupFromLibrary>
        </div>
    );
};

export default Comerciales;
