import { beforeEach, describe, expect, it, vi } from "vitest";

const deepl = vi.hoisted(() => ({
  criarCliente: vi.fn(),
  traduzirTexto: vi.fn(),
}));

vi.mock("deepl-node", () => ({
  DeepLClient: class {
    constructor(...argumentos: unknown[]) {
      deepl.criarCliente(...argumentos);
    }

    translateText(...argumentos: unknown[]) {
      return deepl.traduzirTexto(...argumentos);
    }
  },
}));

import { criarTradutorDeepL } from "../../src/integrations/deepl/translator.js";

describe("adaptador DeepL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("usa a URL configurada e solicita detecção automática do idioma de origem", async () => {
    deepl.traduzirTexto.mockResolvedValue({
      text: "Bonjour",
      detectedSourceLang: "fr",
    });
    const tradutor = criarTradutorDeepL({
      authKey: "chave-de-teste",
      apiUrl: "https://api.deepl.com",
    });

    await expect(tradutor.traduzir("Olá", "PT")).resolves.toEqual({
      textoTraduzido: "Bonjour",
      idiomaOrigemDetectado: "fr",
    });
    expect(deepl.criarCliente).toHaveBeenCalledWith("chave-de-teste", {
      serverUrl: "https://api.deepl.com",
    });
    expect(deepl.traduzirTexto).toHaveBeenCalledWith("Olá", null, "PT");
  });

  it("rejeita idioma de origem retornado fora do contrato", async () => {
    deepl.traduzirTexto.mockResolvedValue({
      text: "Bonjour",
      detectedSourceLang: "invalid-language-code",
    });
    const tradutor = criarTradutorDeepL({
      authKey: "chave-de-teste",
      apiUrl: "https://api.deepl.com",
    });

    await expect(tradutor.traduzir("Olá", "PT")).rejects.toThrow();
  });
});
