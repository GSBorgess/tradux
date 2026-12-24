import { DeepLClient } from "deepl-node";
import { codigoIdiomaSchema, type CodigoIdioma } from "@tradutor/contracts";

export interface OpcoesTradutorDeepL {
  authKey: string;
  apiUrl: string;
}

export function criarTradutorDeepL({ authKey, apiUrl }: OpcoesTradutorDeepL) {
  const cliente = new DeepLClient(authKey, { serverUrl: apiUrl });

  async function traduzir(texto: string, idiomaDestino: CodigoIdioma) {
    const resultado = await cliente.translateText(texto, null, idiomaDestino);

    return {
      textoTraduzido: resultado.text,
      idiomaOrigemDetectado: codigoIdiomaSchema.parse(
        resultado.detectedSourceLang,
      ),
    };
  }

  return { traduzir };
}
