import { Prisma, type PrismaClient } from "@prisma/client";

type ClienteTransacional = Prisma.TransactionClient;

interface ChaveCota {
  hashDispositivoWindows: string;
  dataUtc: Date;
}

const MAX_TENTATIVAS_TRANSACAO = 32;

async function executarTransacaoSerializavel<T>(
  prisma: PrismaClient,
  operacao: (cliente: ClienteTransacional) => Promise<T>,
): Promise<T> {
  for (let tentativa = 0; ; tentativa += 1) {
    try {
      return await prisma.$transaction(operacao, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (erro) {
      if (
        !(erro instanceof Prisma.PrismaClientKnownRequestError) ||
        erro.code !== "P2034" ||
        tentativa >= MAX_TENTATIVAS_TRANSACAO - 1
      ) {
        throw erro;
      }

      const atrasoMs = Math.min(5 * (tentativa + 1), 50) + Math.floor(Math.random() * 10);
      await new Promise<void>((resolver) => setTimeout(resolver, atrasoMs));
    }
  }
}

export async function expirarReservas(
  cliente: ClienteTransacional,
  agora: Date,
): Promise<void> {
  const vencidas = await cliente.reservaDeCota.findMany({
    where: { estado: "reservada", expiraEm: { lte: agora } },
    select: { id: true, hashDispositivoWindows: true, dataUtc: true },
    orderBy: [
      { hashDispositivoWindows: "asc" },
      { dataUtc: "asc" },
      { id: "asc" },
    ],
  });

  const grupos = new Map<string, { chave: ChaveCota; ids: string[] }>();
  for (const reserva of vencidas) {
    const chave = {
      hashDispositivoWindows: reserva.hashDispositivoWindows,
      dataUtc: reserva.dataUtc,
    };
    const chaveGrupo = `${chave.hashDispositivoWindows}:${chave.dataUtc.toISOString()}`;
    const grupo = grupos.get(chaveGrupo) ?? { chave, ids: [] };
    grupo.ids.push(reserva.id);
    grupos.set(chaveGrupo, grupo);
  }

  for (const { chave, ids } of grupos.values()) {
    const liberadas = await cliente.reservaDeCota.updateMany({
      where: {
        id: { in: ids },
        hashDispositivoWindows: chave.hashDispositivoWindows,
        dataUtc: chave.dataUtc,
        estado: "reservada",
        expiraEm: { lte: agora },
      },
      data: { estado: "liberada" },
    });

    if (liberadas.count > 0) {
      await cliente.cotaAnonima.update({
        where: {
          hashDispositivoWindows_dataUtc: {
            hashDispositivoWindows: chave.hashDispositivoWindows,
            dataUtc: chave.dataUtc,
          },
        },
        data: {
          reservasAtivas: { decrement: liberadas.count },
          atualizadoEm: agora,
        },
      });
    }
  }

  const inicioDoDiaUtc = new Date(
    Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()),
  );
  await cliente.cotaAnonima.deleteMany({
    where: {
      dataUtc: { lt: inicioDoDiaUtc },
      reservasAtivas: 0,
      reservas: { none: { estado: "reservada" } },
    },
  });
}

export async function criarReservaAtomica(
  prisma: PrismaClient,
  entrada: {
    hashDispositivoWindows: string;
    dataUtc: Date;
    agora: Date;
    expiraEm: Date;
  },
): Promise<{ id: string; expiraEm: Date } | null> {
  return executarTransacaoSerializavel(prisma, async (cliente) => {
    await expirarReservas(cliente, entrada.agora);

    const chave = {
      hashDispositivoWindows: entrada.hashDispositivoWindows,
      dataUtc: entrada.dataUtc,
    };
    const cota = await cliente.cotaAnonima.upsert({
      where: {
        hashDispositivoWindows_dataUtc: {
          hashDispositivoWindows: chave.hashDispositivoWindows,
          dataUtc: chave.dataUtc,
        },
      },
      create: { ...chave, atualizadoEm: entrada.agora },
      update: { atualizadoEm: entrada.agora },
    });

    if (cota.traducoesConcluidas + cota.reservasAtivas >= 20) {
      return null;
    }

    await cliente.cotaAnonima.update({
      where: {
        hashDispositivoWindows_dataUtc: {
          hashDispositivoWindows: chave.hashDispositivoWindows,
          dataUtc: chave.dataUtc,
        },
      },
      data: {
        reservasAtivas: { increment: 1 },
        atualizadoEm: entrada.agora,
      },
    });

    return cliente.reservaDeCota.create({
      data: { ...chave, expiraEm: entrada.expiraEm },
      select: { id: true, expiraEm: true },
    });
  });
}

export async function alterarEstadoReserva(
  prisma: PrismaClient,
  id: string,
  estadoFinal: "consumida" | "liberada",
  agora: Date,
): Promise<"alterada" | "ja_liberada" | "expirada"> {
  return executarTransacaoSerializavel(prisma, async (cliente) => {
    const reserva = await cliente.reservaDeCota.findUnique({ where: { id } });
    if (!reserva) {
      throw new Error("A reserva de cota não foi encontrada.");
    }
    if (reserva.estado === "liberada" && estadoFinal === "liberada") {
      return "ja_liberada";
    }
    if (reserva.estado !== "reservada") {
      throw new Error(`Não é possível alterar uma reserva no estado "${reserva.estado}".`);
    }

    const expirou = reserva.expiraEm <= agora;
    const novoEstado = expirou ? "liberada" : estadoFinal;
    const alteracao = await cliente.reservaDeCota.updateMany({
      where: { id, estado: "reservada" },
      data: { estado: novoEstado },
    });
    if (alteracao.count !== 1) {
      throw new Error("A reserva de cota mudou de estado durante a operação.");
    }

    await cliente.cotaAnonima.update({
      where: {
        hashDispositivoWindows_dataUtc: {
          hashDispositivoWindows: reserva.hashDispositivoWindows,
          dataUtc: reserva.dataUtc,
        },
      },
      data:
        novoEstado === "consumida"
          ? {
              reservasAtivas: { decrement: 1 },
              traducoesConcluidas: { increment: 1 },
              atualizadoEm: agora,
            }
          : { reservasAtivas: { decrement: 1 }, atualizadoEm: agora },
    });

    return expirou ? "expirada" : "alterada";
  });
}
