import { describe, expect, it, vi } from "vitest";
import { captureSelectionWithClipboard } from "../../src/main/clipboard-selection.js";

describe("captura de seleção pela área de transferência", () => {
  it("restaura o conteúdo anterior depois de capturar o texto", async () => {
    const snapshot = { text: "conteúdo anterior" };
    const clipboard = {
      snapshot: vi.fn().mockResolvedValue(snapshot),
      clear: vi.fn(),
      restore: vi.fn().mockResolvedValue(undefined),
    };

    await expect(
      captureSelectionWithClipboard(clipboard, async () => "texto selecionado"),
    ).resolves.toBe("texto selecionado");

    expect(clipboard.clear).toHaveBeenCalledOnce();
    expect(clipboard.restore).toHaveBeenCalledWith(snapshot);
  });

  it("restaura o conteúdo anterior quando a seleção não pode ser copiada", async () => {
    const snapshot = { text: "conteúdo anterior" };
    const clipboard = {
      snapshot: vi.fn().mockResolvedValue(snapshot),
      clear: vi.fn(),
      restore: vi.fn().mockResolvedValue(undefined),
    };

    await expect(
      captureSelectionWithClipboard(clipboard, async () => {
        throw new Error("Nenhum texto selecionado.");
      }),
    ).rejects.toThrow("Nenhum texto selecionado.");

    expect(clipboard.restore).toHaveBeenCalledWith(snapshot);
  });

  it("não deixa o clipboard vazio quando já estava vazio", async () => {
    const clipboard = {
      snapshot: vi.fn().mockResolvedValue([]),
      clear: vi.fn(),
      restore: vi.fn().mockResolvedValue(undefined),
    };

    await captureSelectionWithClipboard(clipboard, async () => "texto");

    expect(clipboard.restore).toHaveBeenCalledWith([]);
  });
});
