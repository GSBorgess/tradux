import { describe, expect, it, vi } from "vitest";
import { TranslationClient } from "../../src/main/translation-client.js";

const translationResult = {
  textoOriginal: "Hello",
  textoTraduzido: "Olá",
  idiomaOrigemDetectado: "EN",
  idiomaDestino: "PT",
  cota: {
    limiteDiario: 20,
    traducoesConcluidas: 1,
    restantes: 19,
    renovaEm: "2026-12-27T00:00:00.000Z",
  },
};

const translationInput = {
  texto: "Hello",
  idiomaDestino: "PT",
  identificadorDispositivo: "123e4567-e89b-42d3-a456-426614174000",
};

describe("cliente HTTPS de tradução", () => {
  it("envia a seleção e o identificador do dispositivo à API e valida a resposta", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(translationResult), { status: 200 }),
    );
    const client = new TranslationClient({
      apiUrl: "https://api.tradux.example",
      fetcher,
    });

    await expect(client.translate(translationInput)).resolves.toEqual(
      translationResult,
    );
    expect(fetcher).toHaveBeenCalledWith(
      new URL("https://api.tradux.example/v1/traducoes"),
      expect.objectContaining({
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Identificador-Dispositivo":
            "123e4567-e89b-42d3-a456-426614174000",
        },
        body: JSON.stringify({ texto: "Hello", idiomaDestino: "PT" }),
        redirect: "error",
      }),
    );
  });

  it("rejeita URL sem HTTPS e argumentos que não seguem o contrato", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const httpClient = new TranslationClient({
      apiUrl: "http://api.tradux.example",
      fetcher,
    });
    await expect(httpClient.translate(translationInput)).rejects.toThrow(
      "deve ser uma origem HTTPS válida",
    );

    const client = new TranslationClient({
      apiUrl: "https://api.tradux.example",
      fetcher,
    });
    await expect(
      client.translate({ ...translationInput, idiomaDestino: "invalid!" }),
    ).rejects.toThrow("A solicitação de tradução é inválida");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("apresenta a mensagem de erro validada pela API", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          codigo: "COTA_ESGOTADA",
          mensagem: "A cota diária foi esgotada.",
          idRequisicao: "123e4567-e89b-42d3-a456-426614174000",
        }),
        { status: 429 },
      ),
    );
    const client = new TranslationClient({
      apiUrl: "https://api.tradux.example",
      fetcher,
    });

    await expect(client.translate(translationInput)).rejects.toThrow(
      "A cota diária foi esgotada.",
    );
  });
});
