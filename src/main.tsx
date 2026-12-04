import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import "./index.css";

let reloading = false;

function reloadOnce() {
  if (reloading || sessionStorage.getItem("hangyeoreum-sw-reload") === "1") return;
  reloading = true;
  sessionStorage.setItem("hangyeoreum-sw-reload", "1");
  window.location.reload();
}

registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    void registration?.update();
  },
  onNeedReload: reloadOnce,
});

window.setTimeout(() => sessionStorage.removeItem("hangyeoreum-sw-reload"), 10000);

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
