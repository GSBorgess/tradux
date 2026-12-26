import {
  erroSchema,
  identificadorDispositivoSchema,
  resultadoTraducaoSchema,
  solicitacaoTraducaoSchema,
  type CodigoErro,
} from "@tradutor/contracts";
import type { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import {
  CotaEsgotadaError,
  criarServicoDeCota,
  ReservaExpiradaError,
} from "../quota/quota.service.js";
import {
  criarServicoDeTraducao,
  type AdaptadorTraducao,
} from "./translation.service.js";

const MENSAGEM_REQUISICAO_INVALIDA = "A requisição é inválida.";
const MENSAGEM_TRADUCAO_INDISPONIVEL =
  "O serviço está temporariamente indisponível.";

interface OpcoesRotaTraducoes {
  prisma: PrismaClient;
  segredoHmac: string;
  tradutor: AdaptadorTraducao;
}

function obterRenovacao(agora: Date): string {
  return new Date(
    Date.UTC(
      agora.getUTCFullYear(),
      agora.getUTCMonth(),
      agora.getUTCDate() + 1,
    ),
  ).toISOString();
}

function montarErro(
  codigo: CodigoErro,
  mensagem: string,
  idRequisicao: string,
  renovaEm?: string,
) {
  return erroSchema.parse({
    codigo,
    mensagem,
    idRequisicao,
    ...(renovaEm ? { renovaEm } : {}),
  });
}

export function registrarRotaTraducoes(
  app: FastifyInstance,
  { prisma, segredoHmac, tradutor }: OpcoesRotaTraducoes,
): void {
  const servicoDeCota = criarServicoDeCota({
    prisma,
    segredo: segredoHmac,
  });
  const servicoDeTraducao = criarServicoDeTraducao(tradutor);

  app.post("/v1/traducoes", async (request, reply) => {
    const identificadorWindows =
      request.headers["x-identificador-dispositivo"];
    const identificadorValidado =
      identificadorDispositivoSchema.safeParse(identificadorWindows);
    const solicitacao = solicitacaoTraducaoSchema.safeParse(request.body);

    if (!identificadorValidado.success || !solicitacao.success) {
      return reply
        .status(400)
        .send(
          montarErro(
            "REQUISICAO_INVALIDA",
            MENSAGEM_REQUISICAO_INVALIDA,
            request.id,
          ),
        );
    }

    let reserva: Awaited<ReturnType<typeof servicoDeCota.reservar>>;
    try {
      reserva = await servicoDeCota.reservar({
        identificadorWindows: identificadorValidado.data,
      });
    } catch (erro: unknown) {
      if (!(erro instanceof CotaEsgotadaError)) {
        throw erro;
      }

      const renovaEm = obterRenovacao(new Date());
      return reply
        .status(429)
        .send(
          montarErro(
            "COTA_ESGOTADA",
            "A cota diária de traduções foi esgotada.",
            request.id,
            renovaEm,
          ),
        );
    }

    let resultadoTraducao: Awaited<
      ReturnType<typeof servicoDeTraducao.traduzir>
    >;
    try {
      resultadoTraducao = await servicoDeTraducao.traduzir(solicitacao.data);
    } catch {
      await servicoDeCota.liberar(reserva.id);
      request.log.warn(
        { idRequisicao: request.id },
        "Falha na tradução; reserva de cota liberada.",
      );
      return reply
        .status(503)
        .send(
          montarErro(
            "TRADUCAO_INDISPONIVEL",
            MENSAGEM_TRADUCAO_INDISPONIVEL,
            request.id,
          ),
        );
    }

    try {
      await servicoDeCota.consumir(reserva.id);
    } catch (erro: unknown) {
      if (erro instanceof ReservaExpiradaError) {
        return reply
          .status(503)
          .send(
            montarErro(
              "TRADUCAO_INDISPONIVEL",
              MENSAGEM_TRADUCAO_INDISPONIVEL,
              request.id,
            ),
          );
      }

      await servicoDeCota.liberar(reserva.id);
      throw erro;
    }

    const cota = await servicoDeCota.obterResumo(
      identificadorValidado.data,
    );
    return resultadoTraducaoSchema.parse({ ...resultadoTraducao, cota });
  });
}
