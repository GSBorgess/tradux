import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const desktopRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: resolve(desktopRoot, "src", "renderer"),
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    strictPort: true,
  },
  build: {
    outDir: resolve(desktopRoot, "dist", "renderer"),
    emptyOutDir: true,
  },
});
