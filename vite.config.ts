import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // The app is served behind the Arena preview proxy, which forwards a
    // dynamic preview hostname. Allow any host so the preview loads.
    // (`--host` alone is not enough; Vite otherwise rejects unknown hosts.)
    allowedHosts: true,
  },
});
