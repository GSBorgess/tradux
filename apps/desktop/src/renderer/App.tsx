import { useEffect, useState } from "react";
import { FloatingTranslateButton } from "./components/FloatingTranslateButton.js";
import { LanguageSettings } from "./components/LanguageSettings.js";
import { TranslationPanel } from "./components/TranslationPanel.js";

async function translateSelection(): Promise<void> {
  const preferences = await window.tradux.getPreferences();
  await window.tradux.translateSelection({
    idiomaDestino: preferences.idiomaDestino,
  });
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
  const [targetLanguage, setTargetLanguage] = useState("PT");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferencesError, setPreferencesError] = useState<string | null>(null);

  async function translateAndShowResult(): Promise<void> {
    setTranslationResult(null);
    setTranslationError(null);

    try {
      if (preferencesError) {
        throw new Error(preferencesError);
      }

      let idiomaDestino = targetLanguage;
      if (!preferencesLoaded) {
        const preferences = await window.tradux.getPreferences();
        idiomaDestino = preferences.idiomaDestino;
        setTargetLanguage(idiomaDestino);
      }

      const result = await window.tradux.translateSelection({
        idiomaDestino,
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

  async function saveTargetLanguage(language: string): Promise<void> {
    setSavingPreferences(true);
    setPreferencesError(null);

    try {
      await window.tradux.setTargetLanguage(language);
      setTargetLanguage(language);
    } catch (preferenceFailure) {
      setPreferencesError(
        preferenceFailure instanceof Error
          ? preferenceFailure.message
          : "Não foi possível salvar o idioma de destino.",
      );
    } finally {
      setSavingPreferences(false);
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

  useEffect(() => {
    void window.tradux
      .getPreferences()
      .then((preferences) => {
        setTargetLanguage(preferences.idiomaDestino);
        setPreferencesError(null);
      })
      .catch((preferenceFailure: unknown) => {
        setPreferencesError(
          preferenceFailure instanceof Error
            ? preferenceFailure.message
            : "Não foi possível carregar o idioma de destino.",
        );
      })
      .finally(() => setPreferencesLoaded(true));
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
          <p>
            Selecione texto em um app compatível para ver o botão de tradução.
            Se ele não aparecer, use Ctrl+Shift+T para copiar e traduzir a seleção.
          </p>
        </div>
      </section>

      <LanguageSettings
        idiomaDestino={targetLanguage}
        disabled={!preferencesLoaded || savingPreferences}
        error={preferencesError}
        onChange={(language) => void saveTargetLanguage(language)}
      />

      <TranslationPanel result={translationResult} error={translationError} />

      <footer className="app-footer">
        {error ? <p role="status">{error}</p> : <p>{version ? `Versão ${version}` : "Carregando versão..."}</p>}
      </footer>
    </main>
  );
}
