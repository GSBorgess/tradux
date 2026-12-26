import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TranslationPanel } from "../../src/renderer/components/TranslationPanel";

const result: TranslationResult = {
  textoOriginal: "Hello, world!",
  textoTraduzido: "Olá, mundo!",
  idiomaOrigemDetectado: "EN",
  idiomaDestino: "PT",
  cota: {
    limiteDiario: 20,
    traducoesConcluidas: 1,
    restantes: 19,
    renovaEm: "2026-12-27T00:00:00.000Z",
  },
};

describe("painel de tradução", () => {
  it("apresenta os textos original e traduzido e os idiomas", () => {
    render(<TranslationPanel result={result} error={null} />);

    const panel = screen.getByRole("region", {
      name: "Resultado da tradução",
    });
    expect(within(panel).getByText("Hello, world!")).toBeVisible();
    expect(within(panel).getByText("Olá, mundo!")).toBeVisible();
    expect(within(panel).getByText("EN")).toBeVisible();
    expect(within(panel).getByText("PT")).toBeVisible();
  });

  it("apresenta uma mensagem acessível quando a tradução falha", () => {
    render(
      <TranslationPanel
        result={null}
        error="O serviço de tradução está indisponível. Tente novamente."
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "O serviço de tradução está indisponível. Tente novamente.",
    );
  });
});
