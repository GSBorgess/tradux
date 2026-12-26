import { describe, expect, it } from "vitest";
import { normalizeSelectionBounds } from "../../src/main/selection-monitor.js";

describe("bounds da seleção", () => {
  it("combina os retângulos de uma seleção multilinha", () => {
    expect(
      normalizeSelectionBounds([
        { x: 120, y: 80, width: 40, height: 20 },
        { x: 100, y: 105, width: 70, height: 18 },
      ]),
    ).toEqual({ x: 100, y: 80, width: 70, height: 43 });
  });

  it("representa uma seleção vazia sem bounds", () => {
    expect(normalizeSelectionBounds([])).toBeNull();
  });

  it("rejeita bounds não finitos ou sem área", () => {
    expect(() =>
      normalizeSelectionBounds([{ x: 0, y: 0, width: 0, height: 10 }]),
    ).toThrow("bounds de seleção inválidos");
    expect(() =>
      normalizeSelectionBounds([{ x: Number.NaN, y: 0, width: 10, height: 10 }]),
    ).toThrow("bounds de seleção inválidos");
  });
});
