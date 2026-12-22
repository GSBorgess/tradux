CREATE TYPE "estado_reserva_de_cota" AS ENUM ('reservada', 'consumida', 'liberada');

CREATE TABLE "cotas_anonimas" (
    "hashDispositivoWindows" VARCHAR(64) NOT NULL,
    "dataUtc" DATE NOT NULL,
    "traducoesConcluidas" INTEGER NOT NULL DEFAULT 0,
    "reservasAtivas" INTEGER NOT NULL DEFAULT 0,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cotas_anonimas_pkey" PRIMARY KEY ("hashDispositivoWindows", "dataUtc"),
    CONSTRAINT "cotas_anonimas_traducoes_concluidas_check" CHECK ("traducoesConcluidas" BETWEEN 0 AND 20),
    CONSTRAINT "cotas_anonimas_reservas_ativas_check" CHECK ("reservasAtivas" BETWEEN 0 AND 20),
    CONSTRAINT "cotas_anonimas_limite_diario_check" CHECK ("traducoesConcluidas" + "reservasAtivas" <= 20)
);

CREATE TABLE "reservas_de_cota" (
    "id" UUID NOT NULL,
    "hashDispositivoWindows" VARCHAR(64) NOT NULL,
    "dataUtc" DATE NOT NULL,
    "estado" "estado_reserva_de_cota" NOT NULL DEFAULT 'reservada',
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reservas_de_cota_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "reservas_de_cota_hashDispositivoWindows_dataUtc_fkey"
        FOREIGN KEY ("hashDispositivoWindows", "dataUtc")
        REFERENCES "cotas_anonimas" ("hashDispositivoWindows", "dataUtc")
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX "cotas_anonimas_dataUtc_idx" ON "cotas_anonimas" ("dataUtc");

CREATE INDEX "reservas_de_cota_hashDispositivoWindows_dataUtc_estado_idx"
    ON "reservas_de_cota" ("hashDispositivoWindows", "dataUtc", "estado");

CREATE INDEX "reservas_de_cota_estado_expiraEm_idx"
    ON "reservas_de_cota" ("estado", "expiraEm");
