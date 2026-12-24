import { useEffect, useState } from "react";
import { FloatingTranslateButton } from "./components/FloatingTranslateButton.js";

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
  const [selectionBounds, setSelectionBounds] =
    useState<SelectionBounds | null>(null);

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

  return (
    <main className="app-shell">
      {selectionBounds ? (
        <FloatingTranslateButton
          bounds={selectionBounds}
          onTranslate={translateSelection}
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

      <footer className="app-footer">
        {error ? <p role="status">{error}</p> : <p>{version ? `Versão ${version}` : "Carregando versão..."}</p>}
      </footer>
    </main>
  );
}
