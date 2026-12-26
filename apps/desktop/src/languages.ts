export const targetLanguages = [
  { code: "PT", label: "Português" },
  { code: "PT-BR", label: "Português (Brasil)" },
  { code: "PT-PT", label: "Português (Portugal)" },
  { code: "EN", label: "Inglês" },
  { code: "EN-US", label: "Inglês (Estados Unidos)" },
  { code: "EN-GB", label: "Inglês (Reino Unido)" },
  { code: "ES", label: "Espanhol" },
  { code: "FR", label: "Francês" },
  { code: "DE", label: "Alemão" },
  { code: "IT", label: "Italiano" },
  { code: "NL", label: "Holandês" },
  { code: "PL", label: "Polonês" },
  { code: "RU", label: "Russo" },
  { code: "JA", label: "Japonês" },
  { code: "ZH", label: "Chinês" },
] as const;

export type TargetLanguage = (typeof targetLanguages)[number]["code"];

export function isTargetLanguage(value: unknown): value is TargetLanguage {
  return (
    typeof value === "string" &&
    targetLanguages.some((language) => language.code === value)
  );
}
