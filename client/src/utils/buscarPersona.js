import stringSimilarity from "string-similarity";

/**
 * Busca a la persona de I+D que escribe el comercial.
 *
 * 1. Normaliza los textos: minúsculas, sin tildes, sin signos y sin espacios de más.
 *    Así "ANA lopez" y "Ana López" son lo mismo.
 * 2. Busca por palabras con expresiones regulares: cada palabra escrita tiene
 *    que ser el comienzo de una palabra del nombre, en cualquier orden.
 *      "ana lop"  -> Ana López García
 *      "perez"    -> Juan Antonio Pérez
 *      "j marti"  -> Josep Martí
 * 3. Si no encuentra nada (p. ej. una falta de ortografía: "Ana Lopes"),
 *    prueba por parecido, con un umbral exigente para no acertar "de rebote".
 *
 * Devuelve:
 *   { estado: "encontrada", persona }
 *   { estado: "varias", candidatas: [...] }   -> hay que preguntar cuál
 *   { estado: "ninguna" }
 */

const UMBRAL_PARECIDO = 0.6;
const MAX_CANDIDATAS = 5;

export function normalizar(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "") // quita tildes y diéresis (ñ -> n)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ") // guiones, puntos, comas... -> espacio
        .replace(/\s+/g, " ")
        .trim();
}

// Escapa caracteres especiales para usarlos dentro de una expresión regular.
const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Puntuación de una persona para las palabras escritas (o null si no encaja).
 * Cuantas más palabras coinciden completas (no solo el comienzo), más puntos.
 */
function puntuar(palabras, nombreNormalizado) {
    let puntos = 0;
    for (const palabra of palabras) {
        const exacta = new RegExp(`(^|\\s)${escapar(palabra)}(\\s|$)`);
        const empieza = new RegExp(`(^|\\s)${escapar(palabra)}`);
        if (exacta.test(nombreNormalizado)) puntos += 2;
        else if (empieza.test(nombreNormalizado)) puntos += 1;
        else return null; // todas las palabras escritas deben aparecer
    }
    return puntos;
}

export function buscarPersona(textoEscrito, personal) {
    const palabras = normalizar(textoEscrito).split(" ").filter(Boolean);
    const lista = (personal || []).filter((p) => p && p.nombre);
    if (palabras.length === 0 || lista.length === 0) return { estado: "ninguna" };

    // --- 1. Búsqueda por palabras (expresiones regulares) -------------------
    const coincidencias = lista
        .map((persona) => ({ persona, puntos: puntuar(palabras, normalizar(persona.nombre)) }))
        .filter((c) => c.puntos !== null)
        .sort((a, b) => b.puntos - a.puntos);

    if (coincidencias.length === 1) {
        return { estado: "encontrada", persona: coincidencias[0].persona };
    }
    if (coincidencias.length > 1) {
        // Si una gana claramente (p. ej. "ana lopez" exacto frente a "ana l..."), es esa.
        if (coincidencias[0].puntos > coincidencias[1].puntos) {
            return { estado: "encontrada", persona: coincidencias[0].persona };
        }
        const empatadas = coincidencias.filter((c) => c.puntos === coincidencias[0].puntos);
        return {
            estado: "varias",
            candidatas: empatadas.slice(0, MAX_CANDIDATAS).map((c) => c.persona),
        };
    }

    // --- 2. Por parecido, para faltas de ortografía -------------------------
    const textoNormalizado = palabras.join(" ");
    const { ratings } = stringSimilarity.findBestMatch(
        textoNormalizado,
        lista.map((p) => normalizar(p.nombre))
    );
    // También comparamos solo con el comienzo del nombre (nombre + 1er apellido),
    // porque la gente no suele escribir el nombre completo.
    const parecidas = lista
        .map((persona, i) => {
            const inicio = normalizar(persona.nombre).split(" ").slice(0, palabras.length).join(" ");
            const parecidoInicio = stringSimilarity.compareTwoStrings(textoNormalizado, inicio);
            return { persona, parecido: Math.max(ratings[i].rating, parecidoInicio) };
        })
        .filter((c) => c.parecido >= UMBRAL_PARECIDO)
        .sort((a, b) => b.parecido - a.parecido);

    if (parecidas.length === 0) return { estado: "ninguna" };
    if (parecidas.length === 1 || parecidas[0].parecido - parecidas[1].parecido >= 0.15) {
        return { estado: "encontrada", persona: parecidas[0].persona };
    }
    return {
        estado: "varias",
        candidatas: parecidas.slice(0, MAX_CANDIDATAS).map((c) => c.persona),
    };
}
