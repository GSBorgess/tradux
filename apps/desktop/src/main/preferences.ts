import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { isTargetLanguage, type TargetLanguage } from "../languages.js";

export interface UserPreferences {
  idiomaDestino: TargetLanguage;
}

export const defaultPreferences: UserPreferences = {
  idiomaDestino: "PT",
};

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function parsePreferences(value: unknown): UserPreferences {
  if (
    typeof value !== "object" ||
    value === null ||
    !("idiomaDestino" in value) ||
    !isTargetLanguage(value.idiomaDestino)
  ) {
    throw new Error("As preferências locais do aplicativo são inválidas.");
  }

  return { idiomaDestino: value.idiomaDestino };
}

export class PreferencesStore {
  constructor(private readonly filePath: string) {}

  async get(): Promise<UserPreferences> {
    let contents: string;
    try {
      contents = await readFile(this.filePath, "utf8");
    } catch (error) {
      if (isMissingFileError(error)) {
        return defaultPreferences;
      }

      throw error;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(contents);
    } catch {
      throw new Error("As preferências locais do aplicativo não puderam ser lidas.");
    }

    return parsePreferences(parsed);
  }

  async setTargetLanguage(value: unknown): Promise<UserPreferences> {
    if (!isTargetLanguage(value)) {
      throw new Error("O idioma de destino selecionado não é suportado.");
    }

    const preferences: UserPreferences = { idiomaDestino: value };
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;

    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(temporaryPath, `${JSON.stringify(preferences)}\n`, "utf8");
    await rename(temporaryPath, this.filePath);

    return preferences;
  }
}
