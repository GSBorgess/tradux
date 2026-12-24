import { afterEach, describe, expect, it } from "vitest";
import { EventEmitter } from "node:events";
import { erroSchema } from "@tradutor/contracts";
import {
  criarAplicacao,
  registrarEncerramentoSeguro,
} from "../../src/app.js";
import { validarAmbiente } from "../../src/plugins/environment.js";

const ambienteValido = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://user:password@localhost:5432/tradux",
  DEVICE_HMAC_SECRET: "a".repeat(32),
  DEEPL_AUTH_KEY: "chave-de-teste",
  DEEPL_API_URL: "https://api.deepl.com",
};

const aplicacoes: ReturnType<typeof criarAplicacao>[] = [];

function criarAppTeste(
  destinoLog?: { write: (mensagem: string) => void },
): ReturnType<typeof criarAplicacao> {
  const app = criarAplicacao({
    ambiente: ambienteValido,
    ...(destinoLog ? { destinoLog } : {}),
  });
  aplicacoes.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(aplicacoes.splice(0).map((app) => app.close()));
});

describe("configuração da API", () => {
  it("falha com uma mensagem segura quando o ambiente é inválido", () => {
    const segredo = "segredo-que-nao-deve-aparecer";
    let mensagem = "";

    try {
      validarAmbiente({
        ...ambienteValido,
        DEVICE_HMAC_SECRET: segredo,
        PORT: "porta-invalida",
      });
    } catch (erro) {
      mensagem = String(erro);
    }

    expect(mensagem).toMatch(/PORT/);
    expect(mensagem).not.toContain(segredo);
  });

  it("rejeita origens de tradução que não usam HTTPS", () => {
    expect(() =>
      validarAmbiente({
        ...ambienteValido,
        DEEPL_API_URL: "http://api.deepl.com",
      }),
    ).toThrow(/HTTPS/);
  });

  it("redige corpos e o identificador do dispositivo antes de registrar", () => {
    const registros: string[] = [];
    const app = criarAppTeste({ write: (mensagem) => registros.push(mensagem) });
    const identificador = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const textoPrivado = "texto-de-selecao-confidencial";

    app.log.info(
      {
        body: textoPrivado,
        headers: { "x-identificador-dispositivo": identificador },
        request: {
          body: textoPrivado,
          headers: { "x-identificador-dispositivo": identificador },
        },
      },
      "registro de teste",
    );

    const registro = registros.join("");
    expect(registro).not.toContain(identificador);
    expect(registro).not.toContain(textoPrivado);
  });
});

describe("limites da aplicação", () => {
  it("bloqueia requisições após o limite global de 60 por minuto", async () => {
    const app = criarAppTeste();
    app.register(async (rotas) => {
      rotas.get("/limite-teste", async () => ({ estado: "ok" }));
    });

    for (let indice = 0; indice < 60; indice += 1) {
      const resposta = await app.inject({ method: "GET", url: "/limite-teste" });
      expect(resposta.statusCode).toBe(200);
    }

    const resposta = await app.inject({ method: "GET", url: "/limite-teste" });
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(429);
    expect(erro.codigo).toBe("LIMITE_REQUISICOES");
    expect(erro.mensagem).toContain("Limite de requisições");
  });

  it("rejeita corpos maiores que o limite configurado", async () => {
    const app = criarAppTeste();
    app.register(async (rotas) => {
      rotas.post("/corpo-teste", async () => ({ estado: "ok" }));
    });
    const corpoGrande = JSON.stringify({
      texto: "x".repeat(6 * 1024 * 1024),
    });

    const resposta = await app.inject({
      method: "POST",
      url: "/corpo-teste",
      headers: { "content-type": "application/json" },
      payload: corpoGrande,
    });
    const erro = erroSchema.parse(resposta.json());

    expect(resposta.statusCode).toBe(413);
    expect(erro.codigo).toBe("CORPO_MAIOR_LIMITE");
  });

  it("rejeita traduções sem identificador do Windows antes de acessar o banco", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/v1/traducoes",
      payload: { texto: "Olá", idiomaDestino: "PT" },
    });

    expect(resposta.statusCode).toBe(400);
    expect(erroSchema.parse(resposta.json()).codigo).toBe("REQUISICAO_INVALIDA");
  });
});

describe("encerramento seguro", () => {
  it("fecha a aplicação ao receber SIGTERM e remove os listeners", async () => {
    const app = criarAppTeste();
    const sinais = new EventEmitter();
    let resolverFechamento!: () => void;
    const fechado = new Promise<void>((resolve) => {
      resolverFechamento = resolve;
    });

    registrarEncerramentoSeguro(app, sinais);
    app.addHook("onClose", async () => {
      resolverFechamento();
    });
    sinais.emit("SIGTERM");
    await fechado;

    expect(sinais.listenerCount("SIGINT")).toBe(0);
    expect(sinais.listenerCount("SIGTERM")).toBe(0);
    aplicacoes.splice(aplicacoes.indexOf(app), 1);
  });
});
