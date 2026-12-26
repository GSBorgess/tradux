import { targetLanguages } from "../../languages.js";

interface LanguageSettingsProps {
  idiomaDestino: string;
  disabled: boolean;
  error: string | null;
  onChange(idiomaDestino: string): void;
}

export function LanguageSettings({
  idiomaDestino,
  disabled,
  error,
  onChange,
}: LanguageSettingsProps) {
  return (
    <section className="language-settings" aria-label="Preferências de idioma">
      <label htmlFor="target-language">Idioma de destino</label>
      <select
        id="target-language"
        aria-label="Idioma de destino"
        value={idiomaDestino}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {targetLanguages.map(({ code, label }) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
