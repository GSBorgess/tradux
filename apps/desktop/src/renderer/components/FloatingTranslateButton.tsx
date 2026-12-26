import { useState } from "react";

interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FloatingTranslateButtonProps {
  bounds: SelectionBounds;
  onTranslate(): Promise<void>;
}

export function FloatingTranslateButton({
  bounds,
  onTranslate,
}: FloatingTranslateButtonProps) {
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick(): Promise<void> {
    setIsTranslating(true);
    setError(null);

    try {
      await onTranslate();
    } catch {
      setError("A tradução não pôde ser iniciada. Tente novamente.");
    } finally {
      setIsTranslating(false);
    }
  }

  return (
    <div
      className="floating-translate"
      style={{
        left: bounds.x,
        top: bounds.y + bounds.height + 8,
      }}
    >
      <button
        className="floating-translate-button"
        type="button"
        aria-label="Traduzir seleção"
        disabled={isTranslating}
        onClick={() => void handleClick()}
      >
        {isTranslating ? "Traduzindo..." : "Traduzir"}
      </button>
      {error ? <p role="status">{error}</p> : null}
    </div>
  );
}
