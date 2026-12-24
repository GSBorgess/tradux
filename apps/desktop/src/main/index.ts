import { app, BrowserWindow, ipcMain } from "electron";
import { join } from "node:path";
import { isTrustedIpcSender, isTrustedRendererUrl } from "./ipc-security.js";
import { SelectionMonitor } from "./selection-monitor.js";

const isDevelopment = process.argv.includes("--dev");
const developmentRendererUrl = "http://127.0.0.1:5173/";
const rendererFilePath = join(app.getAppPath(), "dist", "renderer", "index.html");

let mainWindow: BrowserWindow | null = null;
let selectionMonitor: SelectionMonitor | null = null;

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

function startSelectionMonitoring(): void {
  if (process.platform !== "win32") {
    return;
  }

  selectionMonitor = new SelectionMonitor({
    onSelectionBounds: (bounds) => {
      const window = mainWindow;
      if (window && !window.isDestroyed()) {
        window.webContents.send("selection:bounds", bounds);
      }
    },
    onError: handleStartupError,
  });
}

function stopSelectionMonitoring(): void {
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
    registerIpcHandlers();
    return createWindow();
  })
  .then(startSelectionMonitoring)
  .catch(handleStartupError);
