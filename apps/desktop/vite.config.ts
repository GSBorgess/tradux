import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const desktopRoot = fileURLToPath(new URL(".", import.meta.url));

const developmentCspPlugin: Plugin = {
  name: "development-csp",
  apply: "serve",
  transformIndexHtml(html) {
    return html.replace(
      "script-src 'self';",
      "script-src 'self' 'unsafe-inline';",
    );
  },
};

export default defineConfig({
  root: resolve(desktopRoot, "src", "renderer"),
  plugins: [react(), developmentCspPlugin],
  server: {
    host: "127.0.0.1",
    strictPort: true,
  },
  build: {
    outDir: resolve(desktopRoot, "dist", "renderer"),
    emptyOutDir: true,
  },
});
