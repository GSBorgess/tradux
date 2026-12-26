export {};

declare global {
  interface SelectionBounds {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  interface TranslationResult {
    textoOriginal: string;
    textoTraduzido: string;
    idiomaOrigemDetectado: string;
    idiomaDestino: string;
    cota: {
      limiteDiario: 20;
      traducoesConcluidas: number;
      restantes: number;
      renovaEm: string;
    };
  }

  interface Window {
    tradux: {
      getAppVersion(): Promise<string>;
      getPreferences(): Promise<{ idiomaDestino: string }>;
      setTargetLanguage(idiomaDestino: string): Promise<void>;
      onSelectionBounds(
        listener: (bounds: SelectionBounds | null) => void,
      ): () => void;
      onTranslationResult(
        listener: (result: TranslationResult) => void,
      ): () => void;
      onTranslationError(listener: (message: string) => void): () => void;
      readSelection(): Promise<string>;
      translateSelection(request: {
        idiomaDestino: string;
      }): Promise<TranslationResult>;
    };
  }
}
