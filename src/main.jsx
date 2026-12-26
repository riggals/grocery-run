import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

// Register service worker in production HTTPS builds with safe auto-update on iOS/desktop PWAs
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  let didReload = false;
  let hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || didReload) {
      hadController = true;
      return;
    }
    didReload = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    const swUrl = `${import.meta.env.BASE_URL || "/"}sw.js`;
    navigator.serviceWorker
      .register(swUrl, { updateViaCache: "none" })
      .then((reg) => {
        if (reg.waiting) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });

        let lastCheck = Date.now();
        const checkUpdate = () => {
          if (document.visibilityState !== "visible") return;
          if (Date.now() - lastCheck < 60_000) return;
          lastCheck = Date.now();
          reg.update().catch(() => {});
        };
        document.addEventListener("visibilitychange", checkUpdate);
        reg.update().catch(() => {});
      })
      .catch(() => {});
  });
}
