import { afterEach, describe, expect, it } from "vitest";
import { criarAplicacao } from "../../src/app.js";

const ambienteValido = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://user:password@localhost:5432/tradux",
  DEVICE_HMAC_SECRET: "a".repeat(32),
  DEEPL_AUTH_KEY: "chave-de-teste",
  DEEPL_API_URL: "https://api.deepl.com",
};

const aplicacoes: ReturnType<typeof criarAplicacao>[] = [];

function criarAppTeste(): ReturnType<typeof criarAplicacao> {
  const app = criarAplicacao({ ambiente: ambienteValido });
  aplicacoes.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(aplicacoes.splice(0).map((app) => app.close()));
});

describe("GET /saude", () => {
  it("informa que a API está disponível", async () => {
    const resposta = await criarAppTeste().inject({
      method: "GET",
      url: "/saude",
    });

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ estado: "ok" });
  });
});
