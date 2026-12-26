import { PrismaPg } from "@prisma/adapter-pg";
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { erroSchema, resultadoTraducaoSchema } from "@tradutor/contracts";
import { criarAplicacao } from "../../src/app.js";
import { criarServicoDeCota } from "../../src/modules/quota/quota.service.js";

const { traduzirDeepL } = vi.hoisted(() => ({
  traduzirDeepL: vi.fn(),
}));

vi.mock("../../src/integrations/deepl/translator.js", () => ({
  criarTradutorDeepL: vi.fn(() => ({ traduzir: traduzirDeepL })),
}));

const SEGREDO_HMAC = "segredo-de-teste-com-mais-de-32-caracteres";
const IDENTIFICADOR_WINDOWS = "0f8fad5b-d9cb-469f-a165-70867728950e";
const ambienteBase = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DEVICE_HMAC_SECRET: SEGREDO_HMAC,
  DEEPL_AUTH_KEY: "chave-de-teste",
  DEEPL_API_URL: "https://api.deepl.com",
};

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;
let urlBanco: string;
const aplicacoes: ReturnType<typeof criarAplicacao>[] = [];

function criarAppTeste(): ReturnType<typeof criarAplicacao> {
  const app = criarAplicacao({
    ambiente: { ...ambienteBase, DATABASE_URL: urlBanco },
  });
  aplicacoes.push(app);
  return app;
}

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine")
    .withDatabase("tradux_test")
    .withUsername("tradux")
    .withPassword("tradux")
    .start();
  urlBanco = container.getConnectionUri();
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: urlBanco }),
  });

  const migracao = await readFile(
    new URL(
      "../../prisma/migrations/20261222215530_initial_quota/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const comando of migracao
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)) {
    await prisma.$executeRawUnsafe(comando);
  }
}, 120_000);

afterEach(async () => {
  await Promise.all(aplicacoes.splice(0).map((app) => app.close()));
});

beforeEach(async () => {
  await prisma.reservaDeCota.deleteMany();
  await prisma.cotaAnonima.deleteMany();
  traduzirDeepL.mockReset();
  traduzirDeepL.mockResolvedValue({
    textoTraduzido: "Hello",
    idiomaOrigemDetectado: "EN",
  });
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }
  if (container) {
    await container.stop();
  }
});

describe("POST /v1/traducoes", () => {
  it("permite traduzir sem conta e consome a cota após resposta do DeepL", async () => {
    const resposta = await criarAppTeste().inject({
      method: "POST",
      url: "/v1/traducoes",
      headers: {
        "x-identificador-dispositivo": IDENTIFICADOR_WINDOWS,
      },
      payload: { texto: "Olá", idiomaDestino: "PT" },
    });

    expect(resposta.statusCode).toBe(200);
    expect(resultadoTraducaoSchema.parse(resposta.json())).toMatchObject({
      textoOriginal: "Olá",
      textoTraduzido: "Hello",
      idiomaOrigemDetectado: "EN",
      idiomaDestino: "PT",
      cota: {
        limiteDiario: 20,
        traducoesConcluidas: 1,
        restantes: 19,
      },
    });
    expect(traduzirDeepL).toHaveBeenCalledWith("Olá", "PT");

    const cotas = await prisma.cotaAnonima.findMany();
    const reservas = await prisma.reservaDeCota.findMany();
    expect(cotas).toHaveLength(1);
    expect(cotas[0].hashDispositivoWindows).not.toContain(
      IDENTIFICADOR_WINDOWS,
    );
    expect(cotas[0]).toMatchObject({
      traducoesConcluidas: 1,
      reservasAtivas: 0,
    });
    expect(reservas.map(({ estado }) => estado)).toEqual(["consumida"]);
  });

  it("rejeita entrada inválida antes de chamar DeepL ou reservar cota", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/v1/traducoes",
      headers: {
        "x-identificador-dispositivo": IDENTIFICADOR_WINDOWS,
      },
      payload: { texto: "", idiomaDestino: "PT" },
    });

    expect(resposta.statusCode).toBe(400);
    expect(erroSchema.parse(resposta.json()).codigo).toBe("REQUISICAO_INVALIDA");
    expect(traduzirDeepL).not.toHaveBeenCalled();
    await expect(prisma.cotaAnonima.count()).resolves.toBe(0);

    const identificadorInvalido = await app.inject({
      method: "POST",
      url: "/v1/traducoes",
      headers: { "x-identificador-dispositivo": "nao-e-um-uuid" },
      payload: { texto: "Olá", idiomaDestino: "PT" },
    });

    expect(identificadorInvalido.statusCode).toBe(400);
    expect(
      erroSchema.parse(identificadorInvalido.json()).codigo,
    ).toBe("REQUISICAO_INVALIDA");
    expect(traduzirDeepL).not.toHaveBeenCalled();
    await expect(prisma.cotaAnonima.count()).resolves.toBe(0);
  });

  it("libera a reserva quando DeepL falha sem expor o erro interno", async () => {
    traduzirDeepL.mockRejectedValueOnce(
      new Error("detalhe-interno-do-provedor"),
    );

    const resposta = await criarAppTeste().inject({
      method: "POST",
      url: "/v1/traducoes",
      headers: {
        "x-identificador-dispositivo": IDENTIFICADOR_WINDOWS,
      },
      payload: { texto: "Olá", idiomaDestino: "PT" },
    });
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(503);
    expect(erro.codigo).toBe("TRADUCAO_INDISPONIVEL");
    expect(JSON.stringify(erro)).not.toContain(
      "detalhe-interno-do-provedor",
    );

    const cota = await prisma.cotaAnonima.findFirstOrThrow();
    const reserva = await prisma.reservaDeCota.findFirstOrThrow();
    expect(cota).toMatchObject({
      traducoesConcluidas: 0,
      reservasAtivas: 0,
    });
    expect(reserva.estado).toBe("liberada");
  });

  it("bloqueia a cota esgotada antes de chamar DeepL", async () => {
    const servicoDeCota = criarServicoDeCota({
      prisma,
      segredo: SEGREDO_HMAC,
    });

    for (let uso = 0; uso < 20; uso += 1) {
      const reserva = await servicoDeCota.reservar({
        identificadorWindows: IDENTIFICADOR_WINDOWS,
      });
      await servicoDeCota.consumir(reserva.id);
    }

    const resposta = await criarAppTeste().inject({
      method: "POST",
      url: "/v1/traducoes",
      headers: {
        "x-identificador-dispositivo": IDENTIFICADOR_WINDOWS,
      },
      payload: { texto: "Olá", idiomaDestino: "PT" },
    });
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(429);
    expect(erro.codigo).toBe("COTA_ESGOTADA");
    expect(traduzirDeepL).not.toHaveBeenCalled();
  });
});
