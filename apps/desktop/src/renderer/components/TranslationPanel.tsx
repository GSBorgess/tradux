interface TranslationPanelProps {
  result: TranslationResult | null;
  error: string | null;
}

export function TranslationPanel({ result, error }: TranslationPanelProps) {
  if (error) {
    return (
      <section
        className="translation-panel translation-panel-error"
        role="alert"
        aria-label="Erro na tradução"
      >
        <h2>Não foi possível traduzir</h2>
        <p>{error}</p>
      </section>
    );
  }

  if (!result) {
    return null;
  }

  return (
    <section
      className="translation-panel"
      role="region"
      aria-label="Resultado da tradução"
      aria-live="polite"
    >
      <h2>Resultado da tradução</h2>
      <div className="translation-panel-languages">
        <p>
          <span>Idioma detectado</span>
          <strong>{result.idiomaOrigemDetectado}</strong>
        </p>
        <p>
          <span>Idioma de destino</span>
          <strong>{result.idiomaDestino}</strong>
        </p>
      </div>
      <div className="translation-panel-text">
        <h3>Texto original</h3>
        <p>{result.textoOriginal}</p>
      </div>
      <div className="translation-panel-text">
        <h3>Tradução</h3>
        <p>{result.textoTraduzido}</p>
      </div>
    </section>
  );
}
