import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  isTrustedIpcSender,
  isTrustedRendererUrl,
} from "../dist/main/ipc-security.js";

const rendererPath = resolve("dist/renderer/index.html");
const rendererUrl = pathToFileURL(rendererPath).href;

test("accepts only the local Vite renderer in development", () => {
  assert.equal(
    isTrustedRendererUrl("http://127.0.0.1:5173/", true, rendererPath),
    true,
  );
  assert.equal(
    isTrustedRendererUrl("http://127.0.0.1:5173/other", true, rendererPath),
    false,
  );
  assert.equal(
    isTrustedRendererUrl("http://localhost:5173/", true, rendererPath),
    false,
  );
  assert.equal(
    isTrustedRendererUrl("https://127.0.0.1:5173/", true, rendererPath),
    false,
  );
});

test("accepts only the packaged renderer file in production", () => {
  assert.equal(isTrustedRendererUrl(rendererUrl, false, rendererPath), true);
  assert.equal(
    isTrustedRendererUrl(
      pathToFileURL(resolve("dist/renderer/other.html")).href,
      false,
      rendererPath,
    ),
    false,
  );
  assert.equal(
    isTrustedRendererUrl("http://127.0.0.1:5173/", false, rendererPath),
    false,
  );
});

test("accepts IPC only from the live main frame of its trusted window", () => {
  const mainFrame = { url: rendererUrl };
  const webContents = { mainFrame };
  const window = {
    isDestroyed: () => false,
    webContents,
  };
  const event = {
    sender: webContents,
    senderFrame: mainFrame,
  };

  assert.equal(isTrustedIpcSender(event, window, false, rendererPath), true);
  assert.equal(
    isTrustedIpcSender(
      { ...event, senderFrame: { url: rendererUrl } },
      window,
      false,
      rendererPath,
    ),
    false,
  );
  assert.equal(
    isTrustedIpcSender(
      { ...event, senderFrame: { url: "https://example.com/" } },
      window,
      false,
      rendererPath,
    ),
    false,
  );
  assert.equal(
    isTrustedIpcSender(
      event,
      { ...window, isDestroyed: () => true },
      false,
      rendererPath,
    ),
    false,
  );
});
