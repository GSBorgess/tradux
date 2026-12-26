import { app } from "electron";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { createInterface } from "node:readline";

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SelectionMonitorCallbacks {
  onSelectionBounds(bounds: SelectionBounds | null): void;
  onError(error: Error): void;
}

const machineGuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeSelectionBounds(value: unknown): SelectionBounds | null {
  if (!Array.isArray(value)) {
    throw new Error("O auxiliar retornou bounds de seleção inválidos.");
  }

  if (value.length === 0) {
    return null;
  }

  const bounds = value.map((entry): SelectionBounds => {
    if (typeof entry !== "object" || entry === null) {
      throw new Error("O auxiliar retornou bounds de seleção inválidos.");
    }

    const candidate = entry as Record<string, unknown>;
    const { x, y, width, height } = candidate;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      throw new Error("O auxiliar retornou bounds de seleção inválidos.");
    }

    return { x, y, width, height };
  });

  const left = Math.min(...bounds.map(({ x }) => x));
  const top = Math.min(...bounds.map(({ y }) => y));
  const right = Math.max(...bounds.map(({ x, width }) => x + width));
  const bottom = Math.max(...bounds.map(({ y, height }) => y + height));
  const combined = {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };

  if (
    !Number.isFinite(combined.width) ||
    !Number.isFinite(combined.height) ||
    combined.width <= 0 ||
    combined.height <= 0
  ) {
    throw new Error("O auxiliar retornou bounds de seleção inválidos.");
  }

  return combined;
}

function getBridgePath(): string {
  const executableName = "windows-selection-bridge.exe";

  if (app.isPackaged) {
    return join(
      process.resourcesPath,
      "selection-bridge",
      executableName,
    );
  }

  const outputDirectory = resolve(
    app.getAppPath(),
    "..",
    "..",
    "native",
    "windows-selection-bridge",
    "bin",
  );
  const candidates = [
    join(outputDirectory, "Release", "net10.0-windows", executableName),
    join(outputDirectory, "Debug", "net10.0-windows", executableName),
  ];
  const bridgePath = candidates.find((candidate) => existsSync(candidate));

  if (!bridgePath) {
    throw new Error(
      "O auxiliar de seleção do Windows não foi compilado. Compile o projeto native/windows-selection-bridge antes de iniciar o aplicativo.",
    );
  }

  return bridgePath;
}

export class SelectionMonitor {
  private readonly child = spawn(getBridgePath(), [], {
    stdio: "pipe",
    windowsHide: true,
  });
  private readonly output = createInterface({
    input: this.child.stdout,
    crlfDelay: Infinity,
  });
  private stopped = false;
  private failed = false;
  private machineGuid: string | null = null;
  private readonly pendingSelectionReads = new Map<
    string,
    { resolve(text: string): void; reject(error: Error): void }
  >();

  constructor(private readonly callbacks: SelectionMonitorCallbacks) {
    this.child.stderr.resume();
    this.output.on("line", (line) => this.handleLine(line));
    this.child.stdin.on("error", () => {
      this.fail(new Error("Não foi possível solicitar a leitura da seleção."));
    });
    this.child.on("error", () => {
      this.fail(new Error("Não foi possível iniciar o auxiliar de seleção do Windows."));
    });
    this.child.on("exit", (code) => {
      if (!this.stopped && !this.failed) {
        this.fail(
          new Error(
            `O auxiliar de seleção do Windows foi encerrado inesperadamente (código ${code ?? "desconhecido"}).`,
          ),
        );
      }
    });
  }

  getMachineGuid(): string | null {
    return this.machineGuid;
  }

  readSelection(): Promise<string> {
    return this.requestSelection("readSelection");
  }

  copySelection(): Promise<string> {
    return this.requestSelection("copySelection");
  }

  private requestSelection(
    type: "readSelection" | "copySelection",
  ): Promise<string> {
    if (this.stopped || this.failed) {
      return Promise.reject(
        new Error("O monitor de seleção não está disponível."),
      );
    }

    const requestId = randomUUID();
    return new Promise((resolve, reject) => {
      this.pendingSelectionReads.set(requestId, { resolve, reject });
      this.child.stdin.write(
        `${JSON.stringify({ type, requestId })}\n`,
        (error) => {
          if (!error) {
            return;
          }

          this.pendingSelectionReads.delete(requestId);
          reject(new Error("Não foi possível solicitar a leitura da seleção."));
        },
      );
    });
  }

  stop(): void {
    if (this.stopped) {
      return;
    }

    this.stopped = true;
    this.output.close();
    for (const { reject } of this.pendingSelectionReads.values()) {
      reject(new Error("O monitor de seleção foi encerrado."));
    }
    this.pendingSelectionReads.clear();
    if (
      this.child.pid !== undefined &&
      this.child.exitCode === null &&
      !this.child.killed
    ) {
      this.child.kill();
    }
  }

  private handleLine(line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      this.fail(new Error("O auxiliar de seleção do Windows retornou uma mensagem inválida."));
      return;
    }

    if (typeof message !== "object" || message === null) {
      this.fail(new Error("O auxiliar de seleção do Windows retornou uma mensagem inválida."));
      return;
    }

    const candidate = message as Record<string, unknown>;
    switch (candidate.type) {
      case "machineGuid":
        if (
          typeof candidate.value !== "string" ||
          !machineGuidPattern.test(candidate.value)
        ) {
          this.fail(new Error("O identificador do Windows não pôde ser validado."));
          return;
        }

        this.machineGuid = candidate.value;
        return;
      case "selectionBounds":
        try {
          this.callbacks.onSelectionBounds(
            normalizeSelectionBounds(candidate.bounds),
          );
        } catch (error) {
          this.fail(
            error instanceof Error
              ? error
              : new Error("O auxiliar retornou bounds de seleção inválidos."),
          );
        }
        return;
      case "selectionText":
        if (typeof candidate.requestId !== "string") {
          this.fail(
            new Error("O auxiliar retornou uma resposta de seleção inválida."),
          );
          return;
        }

        {
          const pending = this.pendingSelectionReads.get(candidate.requestId);
          if (!pending) {
            return;
          }

          this.pendingSelectionReads.delete(candidate.requestId);
          if (
            typeof candidate.text === "string" &&
            candidate.text.trim().length > 0 &&
            candidate.text.length <= 20_000
          ) {
            pending.resolve(candidate.text);
          } else {
            pending.reject(
              new Error(
                candidate.error === "NO_SELECTION"
                  ? "Nenhum texto selecionado ou copiável foi encontrado."
                  : candidate.error === "COPY_UNAVAILABLE"
                    ? "Não foi possível copiar texto deste aplicativo. Tente selecionar o texto novamente."
                    : "O texto selecionado não pôde ser lido.",
              ),
            );
          }
        }
        return;
      case "bridgeError":
        this.fail(
          new Error(
            `O auxiliar de seleção do Windows informou uma falha (${String(candidate.code ?? "desconhecida")}).`,
          ),
        );
        return;
      default:
        this.fail(new Error("O auxiliar de seleção do Windows retornou uma mensagem inesperada."));
    }
  }

  private fail(error: Error): void {
    if (this.failed || this.stopped) {
      return;
    }

    this.failed = true;
    this.stop();
    this.callbacks.onError(error);
  }
}
