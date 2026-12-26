import {
  erroSchema,
  identificadorDispositivoSchema,
  resultadoTraducaoSchema,
  solicitacaoTraducaoSchema,
} from "@tradutor/contracts";

export interface TranslationClientOptions {
  apiUrl: string | undefined;
  fetcher?: typeof fetch;
}

export interface TranslationInput {
  texto: string;
  idiomaDestino: string;
  identificadorDispositivo: string;
}

function getTranslationUrl(apiUrl: string | undefined): URL {
  if (!apiUrl) {
    throw new Error("A URL da API não foi configurada (TRADUX_API_URL).");
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(apiUrl);
  } catch {
    throw new Error("A URL da API de tradução é inválida.");
  }

  if (
    baseUrl.protocol !== "https:" ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.pathname !== "/" ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new Error("A URL da API de tradução deve ser uma origem HTTPS válida.");
  }

  return new URL("/v1/traducoes", baseUrl);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("A API retornou uma resposta inválida.");
  }
}

export class TranslationClient {
  private readonly fetcher: typeof fetch;

  constructor(private readonly options: TranslationClientOptions) {
    this.fetcher = options.fetcher ?? fetch;
  }

  async translate(input: TranslationInput) {
    const solicitacao = solicitacaoTraducaoSchema.safeParse({
      texto: input.texto,
      idiomaDestino: input.idiomaDestino,
    });
    const identificador = identificadorDispositivoSchema.safeParse(
      input.identificadorDispositivo,
    );

    if (!solicitacao.success || !identificador.success) {
      throw new Error("A solicitação de tradução é inválida.");
    }

    const url = getTranslationUrl(this.options.apiUrl);
    let response: Response;
    try {
      response = await this.fetcher(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Identificador-Dispositivo": identificador.data,
        },
        body: JSON.stringify(solicitacao.data),
        redirect: "error",
      });
    } catch {
      throw new Error("Não foi possível conectar à API de tradução.");
    }

    const body = await readJson(response);
    if (!response.ok) {
      const erro = erroSchema.safeParse(body);
      if (!erro.success) {
        throw new Error("A API retornou uma resposta de erro inválida.");
      }

      throw new Error(erro.data.mensagem);
    }

    const resultado = resultadoTraducaoSchema.safeParse(body);
    if (!resultado.success) {
      throw new Error("A API retornou uma resposta de tradução inválida.");
    }

    return resultado.data;
  }
}
