import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PreferencesStore } from "../../src/main/preferences.js";

describe("preferências locais", () => {
  let directory: string;
  let store: PreferencesStore;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "tradux-preferences-"));
    store = new PreferencesStore(join(directory, "preferences.json"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("usa português como padrão e persiste o idioma escolhido", async () => {
    expect(await store.get()).toEqual({ idiomaDestino: "PT" });

    await expect(store.setTargetLanguage("EN")).resolves.toEqual({
      idiomaDestino: "EN",
    });
    await expect(store.get()).resolves.toEqual({ idiomaDestino: "EN" });
    await expect(
      readFile(join(directory, "preferences.json"), "utf8"),
    ).resolves.toContain('"idiomaDestino":"EN"');
  });

  it("rejeita idioma não suportado sem sobrescrever a preferência existente", async () => {
    await store.setTargetLanguage("EN");

    await expect(store.setTargetLanguage("XX")).rejects.toThrow(
      "O idioma de destino selecionado não é suportado.",
    );
    await expect(store.get()).resolves.toEqual({ idiomaDestino: "EN" });
  });

  it("reporta arquivos de preferências inválidos em vez de usar um padrão silencioso", async () => {
    await store.setTargetLanguage("EN");
    await writeFile(join(directory, "preferences.json"), "{", "utf8");

    await expect(store.get()).rejects.toThrow(
      "As preferências locais do aplicativo não puderam ser lidas.",
    );
  });
});
