import { PrismaPg } from "@prisma/adapter-pg";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PrismaClient } from "@prisma/client";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarServicoDeCota } from "../../src/modules/quota/quota.service.js";

const SEGREDO_HMAC = "segredo-de-teste-com-mais-de-32-caracteres";
const INSTANTE_UTC = new Date();

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;
let servico: ReturnType<typeof criarServicoDeCota>;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine")
    .withDatabase("tradux_test")
    .withUsername("tradux")
    .withPassword("tradux")
    .start();

  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: container.getConnectionUri() }),
  });

  const migracao = await readFile(
    new URL(
      "../../prisma/migrations/20261222215530_initial_quota/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );

  for (const comando of migracao.split(";").map((item) => item.trim()).filter(Boolean)) {
    await prisma.$executeRawUnsafe(comando);
  }

  servico = criarServicoDeCota({ prisma, segredo: SEGREDO_HMAC });
}, 120_000);

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }
  if (container) {
    await container.stop();
  }
});

beforeEach(async () => {
  await prisma.reservaDeCota.deleteMany();
  await prisma.cotaAnonima.deleteMany();
});

describe("cota diária anônima", () => {
  it("não excede 20 reservas em solicitações concorrentes para o mesmo identificador", async () => {
    const identificadorWindows = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const tentativas = await Promise.allSettled(
      Array.from({ length: 32 }, () =>
        servico.reservar({ identificadorWindows, agora: INSTANTE_UTC }),
      ),
    );

    const reservasAceitas = tentativas.filter(
      (
        tentativa,
      ): tentativa is PromiseFulfilledResult<
        Awaited<ReturnType<typeof servico.reservar>>
      > =>
        tentativa.status === "fulfilled",
    );
    expect(reservasAceitas).toHaveLength(20);
    expect(tentativas.filter((tentativa) => tentativa.status === "rejected")).toHaveLength(12);
    await Promise.all(reservasAceitas.map(({ value }) => servico.consumir(value.id)));
    await expect(
      servico.reservar({ identificadorWindows, agora: INSTANTE_UTC }),
    ).rejects.toThrow();

    const cotas = await prisma.cotaAnonima.findMany();
    expect(cotas).toHaveLength(1);
    expect(cotas[0]).toMatchObject({
      traducoesConcluidas: 20,
      reservasAtivas: 0,
    });
  });

  it("isola a cota entre identificadores diferentes", async () => {
    const identificadorA = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const identificadorB = "1f8fad5b-d9cb-469f-a165-70867728950e";

    await Promise.all(
      Array.from({ length: 20 }, () =>
        servico.reservar({ identificadorWindows: identificadorA, agora: INSTANTE_UTC }),
      ),
    );
    await expect(
      servico.reservar({ identificadorWindows: identificadorB, agora: INSTANTE_UTC }),
    ).resolves.toBeDefined();

    const cotas = await prisma.cotaAnonima.findMany();
    expect(cotas).toHaveLength(2);
    expect(cotas.map((cota) => cota.reservasAtivas).sort((a, b) => a - b)).toEqual([1, 20]);
  });

  it("renova a cota na mudança do dia UTC", async () => {
    const identificadorWindows = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const antesDaVirada = new Date("2026-12-31T23:59:59.999Z");
    const depoisDaVirada = new Date("2027-01-01T00:00:00.000Z");

    await servico.reservar({ identificadorWindows, agora: antesDaVirada });
    await servico.reservar({ identificadorWindows, agora: depoisDaVirada });

    const cotas = await prisma.cotaAnonima.findMany({ orderBy: { dataUtc: "asc" } });
    expect(cotas.map((cota) => cota.dataUtc.toISOString())).toEqual([
      "2026-12-31T00:00:00.000Z",
      "2027-01-01T00:00:00.000Z",
    ]);
    expect(cotas.map((cota) => cota.reservasAtivas)).toEqual([1, 1]);
  });

  it("libera uma reserva sem consumir cota e permite reservar novamente", async () => {
    const reserva = await servico.reservar({
      identificadorWindows: "0f8fad5b-d9cb-469f-a165-70867728950e",
      agora: INSTANTE_UTC,
    });

    await servico.liberar(reserva.id);

    const reservaPersistida = await prisma.reservaDeCota.findUniqueOrThrow({
      where: { id: reserva.id },
    });
    const cota = await prisma.cotaAnonima.findFirstOrThrow();

    expect(reservaPersistida.estado).toBe("liberada");
    expect(cota).toMatchObject({ traducoesConcluidas: 0, reservasAtivas: 0 });
    await expect(
      servico.reservar({
        identificadorWindows: "0f8fad5b-d9cb-469f-a165-70867728950e",
        agora: INSTANTE_UTC,
      }),
    ).resolves.toBeDefined();
  });

  it("armazena somente o HMAC e libera reservas expiradas atomicamente", async () => {
    const identificadorWindows = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const servicoComExpiracao = criarServicoDeCota({
      prisma,
      segredo: SEGREDO_HMAC,
      duracaoReservaMs: 1_000,
    });
    const agora = new Date("2026-12-23T12:00:00.000Z");
    const expirada = await servicoComExpiracao.reservar({
      identificadorWindows,
      agora,
    });

    await servicoComExpiracao.reservar({
      identificadorWindows,
      agora: new Date(agora.getTime() + 1_001),
    });

    const cotas = await prisma.cotaAnonima.findMany();
    const reservas = await prisma.reservaDeCota.findMany({ orderBy: { criadoEm: "asc" } });
    const hashEsperado = createHmac("sha256", SEGREDO_HMAC)
      .update(identificadorWindows)
      .digest("hex");

    expect(cotas).toHaveLength(1);
    expect(cotas[0]).toMatchObject({
      hashDispositivoWindows: hashEsperado,
      reservasAtivas: 1,
      traducoesConcluidas: 0,
    });
    expect(cotas[0].hashDispositivoWindows).not.toContain(identificadorWindows);
    expect(reservas.find(({ id }) => id === expirada.id)?.estado).toBe("liberada");
    expect(reservas.filter(({ estado }) => estado === "reservada")).toHaveLength(1);
  });

  it("remove cotas antigas sem reservas ativas após expirar reservas", async () => {
    const servicoComExpiracao = criarServicoDeCota({
      prisma,
      segredo: SEGREDO_HMAC,
      duracaoReservaMs: 1_000,
    });
    const identificadorWindows = "0f8fad5b-d9cb-469f-a165-70867728950e";

    await servicoComExpiracao.reservar({
      identificadorWindows,
      agora: new Date("2026-12-23T23:59:59.000Z"),
    });
    await servicoComExpiracao.reservar({
      identificadorWindows,
      agora: new Date("2026-12-24T00:00:00.001Z"),
    });

    const cotas = await prisma.cotaAnonima.findMany();
    expect(cotas).toHaveLength(1);
    expect(cotas[0].dataUtc.toISOString()).toBe("2026-12-24T00:00:00.000Z");
  });
});
