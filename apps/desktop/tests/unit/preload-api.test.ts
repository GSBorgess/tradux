import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateBounds,
  validateSelectionText,
  validateTranslationRequest,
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
});
