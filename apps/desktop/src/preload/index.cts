import { contextBridge, ipcRenderer } from "electron";
import {
  validateBounds,
  validateSelectionText,
  validateTranslationRequest,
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
  translateSelection: (
    request: TranslationRequest,
  ): Promise<TranslationResult> =>
    ipcRenderer.invoke(
      "translation:request",
      validateTranslationRequest(request),
    ),
});
