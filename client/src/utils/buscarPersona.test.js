import { buscarPersona, normalizar } from "./buscarPersona";

const personal = [
    { id: 1, nombre: "Ana López García" },
    { id: 2, nombre: "Juan Antonio Pérez" },
    { id: 3, nombre: "Josep Martí" },
    { id: 4, nombre: "Ana Belén Ruiz" },
    { id: 5, nombre: "Mª José Núñez" },
];

const nombre = (r) => (r.persona ? r.persona.nombre : null);

test("normaliza mayúsculas, tildes, signos y espacios", () => {
    expect(normalizar("  ANA   López-García. ")).toBe("ana lopez garcia");
    expect(normalizar("Núñez")).toBe("nunez");
});

test.each([
    ["ana lópez", "Ana López García"],
    ["ANA LOPEZ", "Ana López García"],
    ["Ana Lopez Garcia", "Ana López García"],
    ["lopez", "Ana López García"],
    ["garcia ana", "Ana López García"],
    ["ana lop", "Ana López García"],
    ["juan perez", "Juan Antonio Pérez"],
    ["perez", "Juan Antonio Pérez"],
    ["josep", "Josep Martí"],
    ["marti", "Josep Martí"],
    ["j marti", "Josep Martí"],
    ["ana belen", "Ana Belén Ruiz"],
    ["nunez", "Mª José Núñez"],
])("'%s' encuentra a %s", (texto, esperado) => {
    const r = buscarPersona(texto, personal);
    expect(r.estado).toBe("encontrada");
    expect(nombre(r)).toBe(esperado);
});

test("con faltas de ortografía encuentra a la persona por parecido", () => {
    expect(nombre(buscarPersona("Ana Lopes", personal))).toBe("Ana López García");
    // Segundo apellido que no está guardado: sigue siendo Josep Martí
    expect(nombre(buscarPersona("Josep Marti Puig", personal))).toBe("Josep Martí");
    expect(nombre(buscarPersona("Jusep Marti", personal))).toBe("Josep Martí");
});

test("si hay varias posibles, pregunta en lugar de elegir al azar", () => {
    const r = buscarPersona("ana", personal);
    expect(r.estado).toBe("varias");
    expect(r.candidatas.map((p) => p.id).sort()).toEqual([1, 4]);
});

test("no encuentra a quien no existe", () => {
    expect(buscarPersona("Pedro Sánchez", personal).estado).toBe("ninguna");
    expect(buscarPersona("", personal).estado).toBe("ninguna");
    expect(buscarPersona("x", []).estado).toBe("ninguna");
});

test("los caracteres especiales no rompen la expresión regular", () => {
    expect(() => buscarPersona("ana (lopez) [*]", personal)).not.toThrow();
    expect(nombre(buscarPersona("ana (lopez)", personal))).toBe("Ana López García");
});
