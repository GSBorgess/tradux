import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import "./styles.css";

if (new URLSearchParams(window.location.search).has("floating")) {
  document.documentElement.classList.add("floating-window");
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Elemento raiz da interface não encontrado.");
}

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
