import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("tradux", {
  getAppVersion: (): Promise<string> => ipcRenderer.invoke("app:get-version"),
});
