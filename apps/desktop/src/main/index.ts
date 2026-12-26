import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  screen,
} from "electron";
import { join } from "node:path";
import { isTrustedIpcSender, isTrustedRendererUrl } from "./ipc-security.js";
import { validateTranslationRequest } from "../preload/ipc-validation.js";
import {
  SelectionMonitor,
  type SelectionBounds,
} from "./selection-monitor.js";
import { TranslationClient } from "./translation-client.js";
import { PreferencesStore } from "./preferences.js";
import { captureSelectionWithClipboard } from "./clipboard-selection.js";

const isDevelopment = process.argv.includes("--dev");
const developmentRendererUrl = "http://127.0.0.1:5173/";
const rendererFilePath = join(app.getAppPath(), "dist", "renderer", "index.html");
const floatingWindowSize = { width: 320, height: 72 };

let mainWindow: BrowserWindow | null = null;
let floatingWindow: BrowserWindow | null = null;
let selectionMonitor: SelectionMonitor | null = null;
let preferencesStore: PreferencesStore | null = null;
const translationClient = new TranslationClient({
  apiUrl: process.env.TRADUX_API_URL,
});

function secureRendererWindow(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedRendererUrl(url, isDevelopment, rendererFilePath)) {
      event.preventDefault();
    }
  });
  window.webContents.on("will-redirect", (event, url) => {
    if (!isTrustedRendererUrl(url, isDevelopment, rendererFilePath)) {
      event.preventDefault();
    }
  });
}

function updateFloatingWindow(bounds: SelectionBounds | null): void {
  if (!bounds) {
    floatingWindow?.close();
    floatingWindow = null;
    return;
  }

  const { width, height } = floatingWindowSize;
  const selectionX = Math.round(bounds.x);
  const selectionY = Math.round(bounds.y + bounds.height + 8);
  const { workArea } = screen.getDisplayNearestPoint({
    x: selectionX,
    y: selectionY,
  });
  const x = Math.max(
    workArea.x,
    Math.min(selectionX, workArea.x + workArea.width - width),
  );
  const y = Math.max(
    workArea.y,
    Math.min(selectionY, workArea.y + workArea.height - height),
  );

  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.setBounds({ x, y, width, height });
    if (!floatingWindow.isVisible()) {
      floatingWindow.showInactive();
    }
    return;
  }

  const window = new BrowserWindow({
    ...floatingWindowSize,
    x,
    y,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(app.getAppPath(), "dist", "preload", "index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  floatingWindow = window;
  secureRendererWindow(window);
  window.on("ready-to-show", () => {
    if (floatingWindow === window) {
      window.showInactive();
    }
  });
  window.on("closed", () => {
    if (floatingWindow === window) {
      floatingWindow = null;
    }
  });

  const loadPromise = isDevelopment
    ? window.loadURL(`${developmentRendererUrl}?floating=1`)
    : window.loadFile(rendererFilePath, { query: { floating: "1" } });
  void loadPromise.catch((error: unknown) => {
    console.error("Falha ao carregar o botão flutuante:", error);
    if (floatingWindow === window) {
      window.close();
    }
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle("app:get-version", (event) => {
    const window = mainWindow;

    if (
      !window ||
      !isTrustedIpcSender(event, window, isDevelopment, rendererFilePath)
    ) {
      throw new Error("Origem IPC não confiável.");
    }

    return app.getVersion();
  });

  ipcMain.handle("preferences:get", (event) => {
    const requestingWindow = [mainWindow, floatingWindow].find(
      (window) =>
        window !== null &&
        isTrustedIpcSender(event, window, isDevelopment, rendererFilePath),
    );

    if (!requestingWindow) {
      throw new Error("Origem IPC não confiável.");
    }

    if (!preferencesStore) {
      throw new Error("As preferências do aplicativo não estão disponíveis.");
    }

    return preferencesStore.get();
  });

  ipcMain.handle("preferences:set-target-language", (event, value: unknown) => {
    const window = mainWindow;

    if (
      !window ||
      !isTrustedIpcSender(event, window, isDevelopment, rendererFilePath)
    ) {
      throw new Error("Origem IPC não confiável.");
    }

    if (!preferencesStore) {
      throw new Error("As preferências do aplicativo não estão disponíveis.");
    }

    return preferencesStore.setTargetLanguage(value);
  });

  ipcMain.handle("selection:read", (event) => {
    const window = mainWindow;

    if (
      !window ||
      !isTrustedIpcSender(event, window, isDevelopment, rendererFilePath)
    ) {
      throw new Error("Origem IPC não confiável.");
    }

    if (!selectionMonitor) {
      throw new Error("O monitor de seleção não está disponível.");
    }

    return selectionMonitor.readSelection();
  });

  ipcMain.handle("translation:request", async (event, value: unknown) => {
    const requestingWindow = [mainWindow, floatingWindow].find(
      (window) =>
        window !== null &&
        isTrustedIpcSender(event, window, isDevelopment, rendererFilePath),
    );

    if (!requestingWindow) {
      throw new Error("Origem IPC não confiável.");
    }

    try {
      const request = validateTranslationRequest(value);
      if (!selectionMonitor) {
        throw new Error("O monitor de seleção não está disponível.");
      }

      const texto = await selectionMonitor.readSelection();
      const result = await translateText(texto, request.idiomaDestino);

      if (
        requestingWindow === floatingWindow &&
        mainWindow &&
        !mainWindow.isDestroyed()
      ) {
        mainWindow.webContents.send("translation:result", result);
      }

      return result;
    } catch (error) {
      if (
        requestingWindow === floatingWindow &&
        mainWindow &&
        !mainWindow.isDestroyed()
      ) {
        mainWindow.webContents.send(
          "translation:error",
          error instanceof Error
            ? error.message
            : "Não foi possível concluir a tradução. Tente novamente.",
        );
      }

      throw error;
    }
  });
}

async function createWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 520,
    height: 380,
    minWidth: 420,
    minHeight: 320,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(app.getAppPath(), "dist", "preload", "index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow = window;

  secureRendererWindow(window);
  window.on("ready-to-show", () => window.show());
  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  if (isDevelopment) {
    await window.loadURL(developmentRendererUrl);
  } else {
    await window.loadFile(rendererFilePath);
  }
}

async function translateText(texto: string, idiomaDestino: string) {
  if (!selectionMonitor) {
    throw new Error("O monitor de seleção não está disponível.");
  }

  const identificadorDispositivo = selectionMonitor.getMachineGuid();
  if (!identificadorDispositivo) {
    throw new Error("O identificador do Windows ainda não está disponível.");
  }

  return translationClient.translate({
    texto,
    idiomaDestino,
    identificadorDispositivo,
  });
}

function showTranslationResult(result: Awaited<ReturnType<typeof translateText>>) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send("translation:result", result);
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function showTranslationError(error: unknown): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(
    "translation:error",
    error instanceof Error
      ? error.message
      : "Não foi possível concluir a tradução. Tente novamente.",
  );
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

async function translateHotkeySelection(): Promise<void> {
  try {
    if (!selectionMonitor || !preferencesStore) {
      throw new Error("O monitor de seleção ainda não está disponível.");
    }

    const texto = await captureSelectionWithClipboard(
      {
        snapshot: () => clipboard.read(),
        clear: () => clipboard.clear(),
        restore: async (snapshot) => {
          if (snapshot.length === 0) {
            clipboard.clear();
          } else {
            await clipboard.write(snapshot);
          }
        },
      },
      () => selectionMonitor!.copySelection(),
    );
    const { idiomaDestino } = await preferencesStore.get();
    showTranslationResult(await translateText(texto, idiomaDestino));
  } catch (error) {
    showTranslationError(error);
  }
}

function startSelectionMonitoring(): void {
  if (process.platform !== "win32") {
    return;
  }

  selectionMonitor = new SelectionMonitor({
    onSelectionBounds: (bounds) => {
      updateFloatingWindow(bounds);
    },
    onError: handleStartupError,
  });

  if (
    !globalShortcut.register("CommandOrControl+Shift+T", () => {
      void translateHotkeySelection();
    })
  ) {
    showTranslationError(
      new Error(
        "O atalho Ctrl+Shift+T não pôde ser registrado; ele pode estar em uso por outro aplicativo.",
      ),
    );
  }
}

function stopSelectionMonitoring(): void {
  globalShortcut.unregister("CommandOrControl+Shift+T");
  selectionMonitor?.stop();
  selectionMonitor = null;
}

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void createWindow().catch(handleStartupError);
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", stopSelectionMonitoring);

function handleStartupError(error: unknown): void {
  stopSelectionMonitoring();
  console.error("Falha ao iniciar o aplicativo desktop:", error);
  app.exit(1);
}

void app
  .whenReady()
  .then(() => {
    preferencesStore = new PreferencesStore(
      join(app.getPath("userData"), "preferences.json"),
    );
    registerIpcHandlers();
    return createWindow();
  })
  .then(startSelectionMonitoring)
  .catch(handleStartupError);
