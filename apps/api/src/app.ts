import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import type { CodigoErro } from "@tradutor/contracts";
import { criarTradutorDeepL } from "./integrations/deepl/translator.js";
import { validarAmbiente } from "./plugins/environment.js";
import { registrarRateLimit } from "./plugins/rate-limit.js";
import { registrarRotaTraducoes } from "./modules/translation/translation.route.js";
import { registrarRotaSaude } from "./routes/health.route.js";

type InstanciaApi = ReturnType<typeof Fastify>;
type SinalEncerramento = "SIGINT" | "SIGTERM";

interface ProcessoSinais {
  once: (sinal: SinalEncerramento, listener: () => void) => unknown;
  off: (sinal: SinalEncerramento, listener: () => void) => unknown;
}

const LIMITE_CORPO_BYTES = 6 * 1024 * 1024;
const CAMPOS_SENSIVEIS_LOG = [
  "body",
  "req.body",
  "request.body",
  "headers.x-identificador-dispositivo",
  "req.headers.x-identificador-dispositivo",
  "request.headers.x-identificador-dispositivo",
];

type ErroPublico = {
  statusCode: 400 | 413 | 429 | 500 | 503;
  codigo: CodigoErro;
  mensagem: string;
};

function obterErroPublico(statusCode?: number): ErroPublico {
  switch (statusCode) {
    case 400:
      return {
        statusCode,
        codigo: "REQUISICAO_INVALIDA",
        mensagem: "A requisição é inválida.",
      };
    case 413:
      return {
        statusCode,
        codigo: "CORPO_MAIOR_LIMITE",
        mensagem: "O conteúdo enviado excede o limite permitido.",
      };
    case 429:
      return {
        statusCode,
        codigo: "LIMITE_REQUISICOES",
        mensagem: "Limite de requisições excedido. Tente novamente mais tarde.",
      };
    case 503:
      return {
        statusCode,
        codigo: "TRADUCAO_INDISPONIVEL",
        mensagem: "O serviço está temporariamente indisponível.",
      };
    default:
      return {
        statusCode: 500,
        codigo: "ERRO_INTERNO",
        mensagem: "Ocorreu um erro interno. Tente novamente mais tarde.",
      };
  }
}

function obterStatusCode(erro: unknown): number | undefined {
  if (
    typeof erro !== "object" ||
    erro === null ||
    !("statusCode" in erro) ||
    typeof erro.statusCode !== "number"
  ) {
    return undefined;
  }

  return erro.statusCode;
}

export interface OpcoesAplicacao {
  ambiente?: NodeJS.ProcessEnv;
  destinoLog?: { write: (mensagem: string) => void };
}

export function registrarEncerramentoSeguro(
  app: InstanciaApi,
  processo: ProcessoSinais = process,
): void {
  let encerramento: Promise<void> | undefined;

  const removerListeners = () => {
    processo.off("SIGINT", aoInterromper);
    processo.off("SIGTERM", aoTerminar);
  };
  const encerrar = (sinal: SinalEncerramento): void => {
    if (encerramento) {
      return;
    }

    app.log.info({ sinal }, "Encerrando a API de forma segura.");
    removerListeners();
    encerramento = app.close().catch((erro: unknown) => {
      app.log.error(
        {
          tipoErro: erro instanceof Error ? erro.name : "Erro desconhecido",
        },
        "Falha ao encerrar a API.",
      );
      process.exitCode = 1;
    });
  };
  function aoInterromper(): void {
    encerrar("SIGINT");
  }

  function aoTerminar(): void {
    encerrar("SIGTERM");
  }

  app.addHook("onClose", async () => {
    removerListeners();
  });

  processo.once("SIGINT", aoInterromper);
  processo.once("SIGTERM", aoTerminar);
}

export function criarAplicacao({
  ambiente = process.env,
  destinoLog,
}: OpcoesAplicacao = {}): InstanciaApi {
  const configuracao = validarAmbiente(ambiente);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: configuracao.DATABASE_URL }),
  });
  const app = Fastify({
    bodyLimit: LIMITE_CORPO_BYTES,
    genReqId: () => randomUUID(),
    logger: {
      level: configuracao.LOG_LEVEL,
      redact: {
        paths: CAMPOS_SENSIVEIS_LOG,
        censor: "[REDACTED]",
      },
      serializers: {
        req: (request) => ({
          method: request.method,
          url: request.url,
          ...(request.headers.host ? { host: request.headers.host } : {}),
          ...(request.socket.remoteAddress
            ? { remoteAddress: request.socket.remoteAddress }
            : {}),
          ...(request.socket.remotePort !== undefined
            ? { remotePort: request.socket.remotePort }
            : {}),
        }),
      },
      ...(destinoLog ? { stream: destinoLog } : {}),
    },
  });

  registrarRateLimit(app);
  registrarRotaSaude(app);
  registrarRotaTraducoes(app, {
    prisma,
    segredoHmac: configuracao.DEVICE_HMAC_SECRET,
    tradutor: criarTradutorDeepL({
      authKey: configuracao.DEEPL_AUTH_KEY,
      apiUrl: configuracao.DEEPL_API_URL,
    }),
  });
  app.addHook("onClose", async () => {
    await prisma.$disconnect();
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      codigo: "REQUISICAO_INVALIDA",
      mensagem: "A rota solicitada não foi encontrada.",
      idRequisicao: request.id,
    }),
  );

  app.setErrorHandler((erro, request, reply) => {
    const erroPublico = obterErroPublico(obterStatusCode(erro));

    if (erroPublico.statusCode >= 500) {
      request.log.error(
        { idRequisicao: request.id, statusCode: erroPublico.statusCode },
        "Falha ao processar requisição.",
      );
    }

    return reply.status(erroPublico.statusCode).send({
      codigo: erroPublico.codigo,
      mensagem: erroPublico.mensagem,
      idRequisicao: request.id,
    });
  });

  return app;
}
