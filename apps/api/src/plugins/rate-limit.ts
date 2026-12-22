import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";

const LIMITE_REQUISICOES = 60;
const JANELA_LIMITE_MS = 60_000;

export function registrarRateLimit(app: ReturnType<typeof Fastify>): void {
  app.register(rateLimit, {
    global: true,
    max: LIMITE_REQUISICOES,
    timeWindow: JANELA_LIMITE_MS,
    errorResponseBuilder: () =>
      Object.assign(
        new Error("Limite de requisições excedido. Tente novamente mais tarde."),
        { statusCode: 429 },
      ),
  });
}
