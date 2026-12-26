import { contextBridge, ipcRenderer } from "electron";
import {
  validateBounds,
  validateSelectionText,
  validateTranslationError,
  validateTranslationRequest,
  validateTranslationResult,
  type SelectionBounds,
  type TranslationRequest,
  type TranslationResult,
} from "./ipc-validation.js";

contextBridge.exposeInMainWorld("tradux", {
  getAppVersion: (): Promise<string> => ipcRenderer.invoke("app:get-version"),
  onSelectionBounds: (
    listener: (bounds: SelectionBounds | null) => void,
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, value: unknown) => {
      listener(validateBounds(value));
    };

    ipcRenderer.on("selection:bounds", handler);
    return () => ipcRenderer.removeListener("selection:bounds", handler);
  },
  readSelection: async (): Promise<string> =>
    validateSelectionText(await ipcRenderer.invoke("selection:read")),
  onTranslationResult: (
    listener: (result: TranslationResult) => void,
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, value: unknown) => {
      listener(validateTranslationResult(value));
    };

    ipcRenderer.on("translation:result", handler);
    return () => ipcRenderer.removeListener("translation:result", handler);
  },
  onTranslationError: (listener: (message: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, value: unknown) => {
      listener(validateTranslationError(value));
    };

    ipcRenderer.on("translation:error", handler);
    return () => ipcRenderer.removeListener("translation:error", handler);
  },
  translateSelection: (
    request: TranslationRequest,
  ): Promise<TranslationResult> =>
    ipcRenderer.invoke(
      "translation:request",
      validateTranslationRequest(request),
    ),
});
