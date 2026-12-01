import { render } from "preact";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import "./styles.css";

const root = document.getElementById("app");
if (!root) throw new Error("#app not found");
render(<App />, root);

// Offline shell. The worker file is built locally by vite-plugin-pwa (Workbox bundled, no CDN).
if (import.meta.env.PROD && "serviceWorker" in navigator) registerSW({ immediate: true });
