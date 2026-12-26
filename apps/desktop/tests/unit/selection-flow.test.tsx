import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/renderer/App";

type Bounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type TranslationResult = {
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
};

type SelectionApi = {
  getAppVersion: () => Promise<string>;
  getPreferences: () => Promise<{ idiomaDestino: string }>;
  onSelectionBounds: (listener: (bounds: Bounds | null) => void) => () => void;
  onTranslationResult: (
    listener: (result: TranslationResult) => void,
  ) => () => void;
  onTranslationError: (listener: (message: string) => void) => () => void;
  setTargetLanguage: (language: string) => Promise<void>;
  translateSelection: (request: {
    idiomaDestino: string;
  }) => Promise<TranslationResult>;
};

const result: TranslationResult = {
  textoOriginal: "Hello, world!",
  textoTraduzido: "Olá, mundo!",
  idiomaOrigemDetectado: "EN",
  idiomaDestino: "PT",
  cota: {
    limiteDiario: 20,
    traducoesConcluidas: 1,
    restantes: 19,
    renovaEm: "2026-12-25T00:00:00.000Z",
  },
};

const selectionBounds: Bounds = { x: 120, y: 80, width: 140, height: 24 };

describe("fluxo de tradução de seleção", () => {
  let api: SelectionApi;
  let selectionListener: ((bounds: Bounds | null) => void) | undefined;
  let translationResultListener:
    | ((result: TranslationResult) => void)
    | undefined;
  let translationErrorListener: ((message: string) => void) | undefined;

  beforeEach(() => {
    selectionListener = undefined;
    translationResultListener = undefined;
    translationErrorListener = undefined;
    api = {
      getAppVersion: vi.fn().mockResolvedValue("0.1.0"),
      getPreferences: vi.fn().mockResolvedValue({ idiomaDestino: "PT" }),
      onSelectionBounds: vi.fn((listener) => {
        selectionListener = listener;
        return vi.fn();
      }),
      onTranslationResult: vi.fn((listener) => {
        translationResultListener = listener;
        return vi.fn();
      }),
      onTranslationError: vi.fn((listener) => {
        translationErrorListener = listener;
        return vi.fn();
      }),
      setTargetLanguage: vi.fn().mockResolvedValue(undefined),
      translateSelection: vi.fn().mockResolvedValue(result),
    };

    Object.defineProperty(window, "tradux", {
      configurable: true,
      value: api,
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as Partial<Window>).tradux;
  });

  it("mostra o botão flutuante sem enviar a seleção antes do clique", async () => {
    const user = userEvent.setup();
    render(<App />);

    act(() => selectionListener?.(selectionBounds));

    const translateButton = await screen.findByRole("button", {
      name: "Traduzir seleção",
    });
    expect(api.translateSelection).not.toHaveBeenCalled();

    await user.click(translateButton);

    expect(api.translateSelection).toHaveBeenCalledOnce();
    expect(api.translateSelection).toHaveBeenCalledWith({
      idiomaDestino: "PT",
    });
  });

  it("não envia a seleção quando ela é cancelada antes do acionamento", async () => {
    render(<App />);

    act(() => selectionListener?.(selectionBounds));
    expect(
      await screen.findByRole("button", { name: "Traduzir seleção" }),
    ).toBeVisible();

    act(() => selectionListener?.(null));

    expect(
      screen.queryByRole("button", { name: "Traduzir seleção" }),
    ).not.toBeInTheDocument();
    expect(api.translateSelection).not.toHaveBeenCalled();
  });

  it("apresenta o resultado da tradução no painel", async () => {
    const user = userEvent.setup();
    render(<App />);

    act(() => selectionListener?.(selectionBounds));
    await user.click(
      await screen.findByRole("button", { name: "Traduzir seleção" }),
    );

    const panel = await screen.findByRole("region", {
      name: "Resultado da tradução",
    });
    expect(within(panel).getByText("Hello, world!")).toBeVisible();
    expect(within(panel).getByText("Olá, mundo!")).toBeVisible();
    expect(within(panel).getByText(/EN/)).toBeVisible();
  });

  it("apresenta resultados e erros recebidos do botão flutuante", async () => {
    render(<App />);

    act(() => translationResultListener?.(result));
    expect(
      await screen.findByRole("region", { name: "Resultado da tradução" }),
    ).toHaveTextContent("Olá, mundo!");

    act(() =>
      translationErrorListener?.("O serviço de tradução está indisponível."),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O serviço de tradução está indisponível.",
    );
  });

  it("salva o idioma escolhido e o usa na próxima tradução", async () => {
    const user = userEvent.setup();
    render(<App />);

    const languageSelector = await screen.findByRole("combobox", {
      name: "Idioma de destino",
    });
    expect(languageSelector).toHaveValue("PT");

    await user.selectOptions(languageSelector, "EN");
    expect(api.setTargetLanguage).toHaveBeenCalledWith("EN");

    act(() => selectionListener?.(selectionBounds));
    await user.click(
      await screen.findByRole("button", { name: "Traduzir seleção" }),
    );

    expect(api.translateSelection).toHaveBeenCalledWith({
      idiomaDestino: "EN",
    });
  });
});
