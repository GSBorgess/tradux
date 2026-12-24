import { createHmac } from "node:crypto";
import { identificadorDispositivoSchema } from "@tradutor/contracts";
import type { PrismaClient } from "@prisma/client";
import { alterarEstadoReserva, criarReservaAtomica } from "./quota.repository.js";

const DURACAO_RESERVA_MS = 2 * 60 * 1000;

export class CotaEsgotadaError extends Error {
  constructor() {
    super("A cota diária de traduções foi esgotada.");
    this.name = "CotaEsgotadaError";
  }
}

export class ReservaExpiradaError extends Error {
  constructor() {
    super("A reserva de cota expirou antes da conclusão.");
    this.name = "ReservaExpiradaError";
  }
}

interface OpcoesServicoDeCota {
  prisma: PrismaClient;
  segredo: string;
  duracaoReservaMs?: number;
}

export function criarServicoDeCota({
  prisma,
  segredo,
  duracaoReservaMs = DURACAO_RESERVA_MS,
}: OpcoesServicoDeCota) {
  if (segredo.length < 32) {
    throw new Error("O segredo HMAC da cota deve ter pelo menos 32 caracteres.");
  }
  if (!Number.isSafeInteger(duracaoReservaMs) || duracaoReservaMs <= 0) {
    throw new Error("A duração da reserva deve ser um inteiro positivo em milissegundos.");
  }

  function gerarHashDispositivo(identificadorWindows: string): string {
    const identificadorValidado = identificadorDispositivoSchema.parse(
      identificadorWindows,
    );
    return createHmac("sha256", segredo)
      .update(identificadorValidado.toLowerCase(), "utf8")
      .digest("hex");
  }

  async function reservar({
    identificadorWindows,
    agora = new Date(),
  }: {
    identificadorWindows: string;
    agora?: Date;
  }) {
    const dataUtc = new Date(
      Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()),
    );
    const reserva = await criarReservaAtomica(prisma, {
      hashDispositivoWindows: gerarHashDispositivo(identificadorWindows),
      dataUtc,
      agora,
      expiraEm: new Date(agora.getTime() + duracaoReservaMs),
    });

    if (!reserva) {
      throw new CotaEsgotadaError();
    }

    return reserva;
  }

  async function consumir(id: string, agora = new Date()): Promise<void> {
    const resultado = await alterarEstadoReserva(prisma, id, "consumida", agora);
    if (resultado === "expirada") {
      throw new ReservaExpiradaError();
    }
  }

  async function liberar(id: string, agora = new Date()): Promise<void> {
    await alterarEstadoReserva(prisma, id, "liberada", agora);
  }

  return { reservar, consumir, liberar };
}
