import { useEffect, useState } from "react";

export function App() {
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.tradux
      .getAppVersion()
      .then(setVersion)
      .catch(() => {
        setError("Não foi possível consultar a versão do aplicativo.");
      });
  }, []);

  return (
    <main className="app-shell">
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
