import { useEffect, useState } from "react";
import { FloatingTranslateButton } from "./components/FloatingTranslateButton.js";
import { TranslationPanel } from "./components/TranslationPanel.js";

async function translateSelection(): Promise<void> {
  await window.tradux.translateSelection({ idiomaDestino: "PT" });
}

export function App() {
  const isFloatingWindow = new URLSearchParams(window.location.search).has(
    "floating",
  );

  if (isFloatingWindow) {
    return (
      <FloatingTranslateButton
        bounds={{ x: 8, y: 8, width: 0, height: 0 }}
        onTranslate={translateSelection}
      />
    );
  }

  return <MainApp />;
}

function MainApp() {
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [translationResult, setTranslationResult] =
    useState<TranslationResult | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [selectionBounds, setSelectionBounds] =
    useState<SelectionBounds | null>(null);

  async function translateAndShowResult(): Promise<void> {
    setTranslationResult(null);
    setTranslationError(null);

    try {
      const result = await window.tradux.translateSelection({
        idiomaDestino: "PT",
      });
      setTranslationResult(result);
    } catch (translationFailure) {
      setTranslationError(
        translationFailure instanceof Error
          ? translationFailure.message
          : "Não foi possível concluir a tradução. Tente novamente.",
      );
    }
  }

  useEffect(() => {
    void window.tradux
      .getAppVersion()
      .then(setVersion)
      .catch(() => {
        setError("Não foi possível consultar a versão do aplicativo.");
      });
  }, []);

  useEffect(
    () => window.tradux.onSelectionBounds(setSelectionBounds),
    [],
  );

  useEffect(() => {
    const unsubscribeResult = window.tradux.onTranslationResult((result) => {
      setTranslationError(null);
      setTranslationResult(result);
    });
    const unsubscribeError = window.tradux.onTranslationError((message) => {
      setTranslationResult(null);
      setTranslationError(message);
    });

    return () => {
      unsubscribeResult();
      unsubscribeError();
    };
  }, []);

  return (
    <main className="app-shell">
      {selectionBounds ? (
        <FloatingTranslateButton
          bounds={selectionBounds}
          onTranslate={translateAndShowResult}
        />
      ) : null}
      <header className="app-header">
        <span className="app-mark" aria-hidden="true">
          T
        </span>
        <div>
          <p className="eyebrow">TRADUX</p>
          <h1>Tradutor de tela</h1>
        </div>
      </header>

      <section className="status-card" aria-live="polite">
        <span className="status-indicator" aria-hidden="true" />
        <div>
          <h2>Aplicativo iniciado</h2>
          <p>A interface está pronta para receber os recursos de tradução.</p>
        </div>
      </section>

      <TranslationPanel result={translationResult} error={translationError} />

      <footer className="app-footer">
        {error ? <p role="status">{error}</p> : <p>{version ? `Versão ${version}` : "Carregando versão..."}</p>}
      </footer>
    </main>
  );
}
