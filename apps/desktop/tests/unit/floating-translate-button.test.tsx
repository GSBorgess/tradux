import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FloatingTranslateButton } from "../../src/renderer/components/FloatingTranslateButton";

afterEach(cleanup);

describe("botão flutuante de tradução", () => {
  it("posiciona-se abaixo da seleção sem traduzir até o clique", async () => {
    const user = userEvent.setup();
    const onTranslate = vi.fn().mockResolvedValue(undefined);
    const bounds = { x: 120, y: 80, width: 140, height: 24 };

    const { container } = render(
      <FloatingTranslateButton bounds={bounds} onTranslate={onTranslate} />,
    );

    const floatingButton = container.querySelector(".floating-translate");
    expect(floatingButton).toHaveStyle({ left: "120px", top: "112px" });
    expect(onTranslate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Traduzir seleção" }));

    expect(onTranslate).toHaveBeenCalledOnce();
  });

  it("exibe uma mensagem se a ação explícita falhar", async () => {
    const user = userEvent.setup();
    const onTranslate = vi.fn().mockRejectedValue(new Error("IPC indisponível"));

    render(
      <FloatingTranslateButton
        bounds={{ x: 1, y: 2, width: 10, height: 10 }}
        onTranslate={onTranslate}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Traduzir seleção" }));

    expect(
      await screen.findByRole("status"),
    ).toHaveTextContent("A tradução não pôde ser iniciada. Tente novamente.");
  });
});
