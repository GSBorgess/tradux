import { isTargetLanguage, type TargetLanguage } from "../languages.js";

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TranslationQuota {
  limiteDiario: 20;
  traducoesConcluidas: number;
  restantes: number;
  renovaEm: string;
}

export interface TranslationResult {
  textoOriginal: string;
  textoTraduzido: string;
  idiomaOrigemDetectado: string;
  idiomaDestino: string;
  cota: TranslationQuota;
}

export interface TranslationRequest {
  idiomaDestino: string;
}

export interface Preferences {
  idiomaDestino: TargetLanguage;
}

const languageCodePattern = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateBounds(value: unknown): SelectionBounds | null {
  if (value === null) {
    return null;
  }

  if (
    !isRecord(value) ||
    Object.keys(value).length !== 4 ||
    !["x", "y", "width", "height"].every((key) => key in value)
  ) {
    throw new Error("O processo principal enviou bounds de seleção inválidos.");
  }

  const { x, y, width, height } = value;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error("O processo principal enviou bounds de seleção inválidos.");
  }

  return { x, y, width, height };
}

export function validateTranslationRequest(
  value: unknown,
): TranslationRequest {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 1 ||
    typeof value.idiomaDestino !== "string" ||
    !languageCodePattern.test(value.idiomaDestino)
  ) {
    throw new Error("A solicitação de tradução é inválida.");
  }

  return { idiomaDestino: value.idiomaDestino };
}

export function validateTargetLanguage(value: unknown): TargetLanguage {
  if (!isTargetLanguage(value)) {
    throw new Error("O idioma de destino selecionado não é suportado.");
  }

  return value;
}

export function validatePreferences(value: unknown): Preferences {
  if (!isRecord(value) || !isTargetLanguage(value.idiomaDestino)) {
    throw new Error("O processo principal enviou preferências inválidas.");
  }

  return { idiomaDestino: value.idiomaDestino };
}

export function validateSelectionText(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > 20_000
  ) {
    throw new Error("O texto selecionado não pôde ser validado.");
  }

  return value;
}

export function validateTranslationResult(value: unknown): TranslationResult {
  if (
    !isRecord(value) ||
    typeof value.textoOriginal !== "string" ||
    typeof value.textoTraduzido !== "string" ||
    typeof value.idiomaOrigemDetectado !== "string" ||
    !languageCodePattern.test(value.idiomaOrigemDetectado) ||
    typeof value.idiomaDestino !== "string" ||
    !languageCodePattern.test(value.idiomaDestino) ||
    !isRecord(value.cota) ||
    value.cota.limiteDiario !== 20 ||
    typeof value.cota.traducoesConcluidas !== "number" ||
    !Number.isInteger(value.cota.traducoesConcluidas) ||
    value.cota.traducoesConcluidas < 0 ||
    value.cota.traducoesConcluidas > 20 ||
    typeof value.cota.restantes !== "number" ||
    !Number.isInteger(value.cota.restantes) ||
    value.cota.restantes < 0 ||
    value.cota.restantes > 20 ||
    typeof value.cota.renovaEm !== "string" ||
    Number.isNaN(Date.parse(value.cota.renovaEm))
  ) {
    throw new Error("O processo principal enviou um resultado de tradução inválido.");
  }

  return {
    textoOriginal: value.textoOriginal,
    textoTraduzido: value.textoTraduzido,
    idiomaOrigemDetectado: value.idiomaOrigemDetectado,
    idiomaDestino: value.idiomaDestino,
    cota: {
      limiteDiario: 20,
      traducoesConcluidas: value.cota.traducoesConcluidas,
      restantes: value.cota.restantes,
      renovaEm: value.cota.renovaEm,
    },
  };
}

export function validateTranslationError(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("O processo principal enviou uma mensagem de erro inválida.");
  }

  return value;
}
