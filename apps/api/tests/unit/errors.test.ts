import { afterEach, describe, expect, it } from "vitest";
import { erroSchema } from "@tradutor/contracts";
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

describe("formato público de erros", () => {
  it("não expõe detalhes de rotas inexistentes", async () => {
    const resposta = await criarAppTeste().inject({
      method: "GET",
      url: "/rota-inexistente",
    });
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(404);
    expect(erro.codigo).toBe("REQUISICAO_INVALIDA");
    expect(erro.mensagem).toBeTruthy();
  });

  it("não expõe detalhes de erros internos e inclui o contrato público", async () => {
    const app = criarAppTeste();
    const detalheInterno = "Falha interna com credencial privada";
    app.get("/erro-interno", async () => {
      throw new Error(detalheInterno);
    });

    const resposta = await app.inject({
      method: "GET",
      url: "/erro-interno",
    });
    const corpo = JSON.stringify(resposta.json());
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(500);
    expect(erro.codigo).toBe("ERRO_INTERNO");
    expect(erro.mensagem).toBeTruthy();
    expect(corpo).not.toContain(detalheInterno);
    expect(corpo).not.toContain("stack");
  });
});
