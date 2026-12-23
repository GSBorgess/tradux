import type { FastifyInstance } from "fastify";

export function registrarRotaSaude(app: FastifyInstance): void {
  app.get("/saude", async () => ({ estado: "ok" as const }));
}
