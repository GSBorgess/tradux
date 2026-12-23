import {
  resultadoTraducaoSchema,
  solicitacaoTraducaoSchema,
  type CodigoIdioma,
  type SolicitacaoTraducao,
} from "@tradutor/contracts";

export interface ResultadoDoTradutor {
  textoTraduzido: string;
  idiomaOrigemDetectado: CodigoIdioma;
}

export interface AdaptadorTraducao {
  traduzir(
    texto: string,
    idiomaDestino: CodigoIdioma,
  ): Promise<ResultadoDoTradutor>;
}

const resultadoTraducaoSemCotaSchema = resultadoTraducaoSchema.omit({
  cota: true,
});

export function criarServicoDeTraducao(adaptador: AdaptadorTraducao) {
  async function traduzir(solicitacao: SolicitacaoTraducao) {
    const solicitacaoValidada = solicitacaoTraducaoSchema.parse(solicitacao);
    const resultado = await adaptador.traduzir(
      solicitacaoValidada.texto,
      solicitacaoValidada.idiomaDestino,
    );

    return resultadoTraducaoSemCotaSchema.parse({
      textoOriginal: solicitacaoValidada.texto,
      textoTraduzido: resultado.textoTraduzido,
      idiomaOrigemDetectado: resultado.idiomaOrigemDetectado,
      idiomaDestino: solicitacaoValidada.idiomaDestino,
    });
  }

  return { traduzir };
}
