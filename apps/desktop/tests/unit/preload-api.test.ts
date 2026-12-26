import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateBounds,
  validateSelectionText,
  validateTranslationError,
  validateTranslationRequest,
  validateTranslationResult,
} from "../../src/preload/ipc-validation";

describe("validação da API IPC do preload", () => {
  it("não depende de arquivos locais em runtime dentro do sandbox", () => {
    const preload = readFileSync(
      resolve(process.cwd(), "dist/preload/index.cjs"),
      "utf8",
    );

    expect(preload).not.toMatch(/require\(["']\.\//);
  });

  it("aceita bounds válidos e seleção ausente", () => {
    expect(
      validateBounds({ x: -20, y: 7, width: 120, height: 24 }),
    ).toEqual({ x: -20, y: 7, width: 120, height: 24 });
    expect(validateBounds(null)).toBeNull();
  });

  it("rejeita bounds malformados e dimensões inválidas", () => {
    expect(() => validateBounds({ x: 1, y: 2 })).toThrow(
      "bounds de seleção inválidos",
    );
    expect(() =>
      validateBounds({ x: 1, y: 2, width: 0, height: 20 }),
    ).toThrow("bounds de seleção inválidos");
  });

  it("valida o texto obtido somente por solicitação explícita", () => {
    expect(validateSelectionText("Texto selecionado")).toBe(
      "Texto selecionado",
    );
    expect(() => validateSelectionText("  ")).toThrow(
      "O texto selecionado não pôde ser validado",
    );
    expect(() => validateSelectionText("x".repeat(20_001))).toThrow(
      "O texto selecionado não pôde ser validado",
    );
  });

  it("valida o idioma e rejeita propriedades inesperadas na solicitação", () => {
    expect(validateTranslationRequest({ idiomaDestino: "pt-BR" })).toEqual({
      idiomaDestino: "pt-BR",
    });
    expect(() =>
      validateTranslationRequest({ idiomaDestino: "invalid!" }),
    ).toThrow("A solicitação de tradução é inválida");
    expect(() =>
      validateTranslationRequest({
        idiomaDestino: "PT",
        texto: "conteúdo inesperado",
      }),
    ).toThrow("A solicitação de tradução é inválida");
  });

  it("valida resultados e mensagens recebidos do processo principal", () => {
    expect(
      validateTranslationResult({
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
      }).textoTraduzido,
    ).toBe("Olá");
    expect(() =>
      validateTranslationResult({
        textoOriginal: "Hello",
        textoTraduzido: "Olá",
        idiomaOrigemDetectado: "EN",
        idiomaDestino: "PT",
        cota: { limiteDiario: 21 },
      }),
    ).toThrow("resultado de tradução inválido");
    expect(validateTranslationError("Tente novamente.")).toBe(
      "Tente novamente.",
    );
    expect(() => validateTranslationError(" ")).toThrow(
      "mensagem de erro inválida",
    );
  });
});
