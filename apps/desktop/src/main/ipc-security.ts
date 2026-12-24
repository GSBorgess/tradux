import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface IpcSenderDetails {
  sender: { mainFrame: unknown };
  senderFrame: { url: string } | null;
}

interface TrustedWindowDetails {
  isDestroyed(): boolean;
  webContents: { mainFrame: unknown };
}

export function isTrustedRendererUrl(
  candidate: string,
  isDevelopment: boolean,
  rendererFilePath: string,
): boolean {
  try {
    const candidateUrl = new URL(candidate);

    if (isDevelopment) {
      return (
        candidateUrl.protocol === "http:" &&
        candidateUrl.hostname === "127.0.0.1" &&
        candidateUrl.port === "5173" &&
        candidateUrl.pathname === "/"
      );
    }

    return (
      candidateUrl.protocol === "file:" &&
      resolve(fileURLToPath(candidateUrl)) === resolve(rendererFilePath)
    );
  } catch {
    return false;
  }
}

export function isTrustedIpcSender(
  event: IpcSenderDetails,
  window: TrustedWindowDetails,
  isDevelopment: boolean,
  rendererFilePath: string,
): boolean {
  const senderFrame = event.senderFrame;

  return (
    !window.isDestroyed() &&
    event.sender === window.webContents &&
    senderFrame !== null &&
    senderFrame === window.webContents.mainFrame &&
    isTrustedRendererUrl(senderFrame.url, isDevelopment, rendererFilePath)
  );
}
