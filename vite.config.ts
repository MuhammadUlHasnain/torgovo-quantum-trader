import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    // Pinned torgovo2 frontend port (MEMORY 2026-10-18): 5175.
    // 8080 is claimed by firefly/torgovo_new — do not use.
    // strictPort: fail loudly instead of silently drifting.
    port: 5175,
    strictPort: true,
    proxy: {
      // Same-origin /api → backend (avoids CORS during integration).
      "/api": {
        target: "http://127.0.0.1:8600",
        changeOrigin: true,
      },
      // Django Channels (ws/bot/<id>/, ws/market/<exchange>/<symbol>/).
      "/ws": {
        target: "ws://127.0.0.1:8600",
        ws: true,
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
