import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { validarAmbiente } from "./plugins/environment.js";
import { registrarRateLimit } from "./plugins/rate-limit.js";

type InstanciaApi = ReturnType<typeof Fastify>;

const LIMITE_CORPO_BYTES = 6 * 1024 * 1024;
const CAMPOS_SENSIVEIS_LOG = [
  "body",
  "req.body",
  "request.body",
  "headers.x-identificador-dispositivo",
  "req.headers.x-identificador-dispositivo",
  "request.headers.x-identificador-dispositivo",
];

export interface OpcoesAplicacao {
  ambiente?: NodeJS.ProcessEnv;
  destinoLog?: { write: (mensagem: string) => void };
}

export function criarAplicacao({
  ambiente = process.env,
  destinoLog,
}: OpcoesAplicacao = {}): InstanciaApi {
  const configuracao = validarAmbiente(ambiente);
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

  return app;
}
