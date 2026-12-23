import { describe, expect, it, vi } from "vitest";
import {
  criarServicoDeTraducao,
  type AdaptadorTraducao,
} from "../../src/modules/translation/translation.service.js";

describe("serviço de tradução", () => {
  it("valida a solicitação e monta o resultado comum sem persistir conteúdo", async () => {
    const adaptador: AdaptadorTraducao = {
      traduzir: vi.fn().mockResolvedValue({
        textoTraduzido: "Hello",
        idiomaOrigemDetectado: "EN",
      }),
    };
    const servico = criarServicoDeTraducao(adaptador);

    await expect(
      servico.traduzir({ texto: "Olá", idiomaDestino: "PT" }),
    ).resolves.toEqual({
      textoOriginal: "Olá",
      textoTraduzido: "Hello",
      idiomaOrigemDetectado: "EN",
      idiomaDestino: "PT",
    });
    expect(adaptador.traduzir).toHaveBeenCalledWith("Olá", "PT");
  });

  it("não chama o provedor quando a solicitação é inválida", async () => {
    const adaptador: AdaptadorTraducao = {
      traduzir: vi.fn(),
    };
    const servico = criarServicoDeTraducao(adaptador);

    await expect(
      servico.traduzir({ texto: "", idiomaDestino: "PT" }),
    ).rejects.toThrow();
    expect(adaptador.traduzir).not.toHaveBeenCalled();
  });
});
