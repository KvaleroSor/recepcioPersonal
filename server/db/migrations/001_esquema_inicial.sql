-- Esquema inicial de Recepción Personal v2
-- Equivale a las colecciones de Firestore + el historial del DoorBird.
-- Cada tabla que viene de Firestore guarda el id original (firestore_id) y el
-- documento completo (datos_originales) para no perder nada en la migración.

-- Personal de I+D (Firestore: personalImasd)
CREATE TABLE personal (
    id               TEXT PRIMARY KEY,           -- mismo id que en Firestore
    nombre           TEXT NOT NULL,
    telefono         TEXT,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX personal_nombre_idx ON personal (lower(nombre));

-- Visitas de comerciales (Firestore: comerciales)
CREATE TABLE visitas_comerciales (
    id                BIGSERIAL PRIMARY KEY,
    firestore_id      TEXT UNIQUE,               -- NULL en registros nuevos
    nombre            TEXT NOT NULL,             -- nombre del comercial
    empresa           TEXT,
    persona_imasd     TEXT,                      -- a quién viene a ver (texto escrito)
    personal_id       TEXT REFERENCES personal (id) ON DELETE SET NULL,
    fecha             TIMESTAMPTZ NOT NULL DEFAULT now(),
    datos_originales  JSONB
);
CREATE INDEX visitas_comerciales_fecha_idx  ON visitas_comerciales (fecha DESC);
CREATE INDEX visitas_comerciales_nombre_idx ON visitas_comerciales (lower(nombre));

-- Entregas de paquetería (Firestore: repartidores)
CREATE TABLE entregas_paqueteria (
    id                BIGSERIAL PRIMARY KEY,
    firestore_id      TEXT UNIQUE,
    repartidor        TEXT NOT NULL,             -- empresa de transporte (SEUR, MRW...)
    uso               TEXT CHECK (uso IN ('empresa', 'personal')),
    codigo_escaneado  TEXT,                      -- para el lector de códigos (fase 5)
    fecha             TIMESTAMPTZ NOT NULL DEFAULT now(),
    datos_originales  JSONB
);
CREATE INDEX entregas_paqueteria_fecha_idx      ON entregas_paqueteria (fecha DESC);
CREATE INDEX entregas_paqueteria_repartidor_idx ON entregas_paqueteria (lower(repartidor));

-- Eventos del DoorBird: timbre, movimiento, RFID
CREATE TABLE eventos_doorbird (
    id      BIGSERIAL PRIMARY KEY,
    tipo    TEXT NOT NULL CHECK (tipo IN ('doorbell', 'motion', 'rfid')),
    origen  TEXT,                                -- 'monitor' o 'http'
    fecha   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX eventos_doorbird_fecha_idx ON eventos_doorbird (fecha DESC);
CREATE INDEX eventos_doorbird_tipo_idx  ON eventos_doorbird (tipo, fecha DESC);

-- Aperturas de puerta desde la app
CREATE TABLE aperturas_puerta (
    id      BIGSERIAL PRIMARY KEY,
    rele    TEXT NOT NULL,                       -- '1' exterior, '2' interior
    ok      BOOLEAN NOT NULL,
    error   TEXT,
    ip      TEXT,                                -- equipo que la pidió
    fecha   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX aperturas_puerta_fecha_idx ON aperturas_puerta (fecha DESC);
