import { defineConfig } from "vitest/config";
import path from "path";

// Vitest config kept separate from vite.config.ts so the dev-server proxy
// setup (ports 5175/8600, Channels WS) is never loaded during tests.
export default defineConfig({
  resolve: {
    // Mirror the "@/*" -> "./src/*" alias from tsconfig.app.json.
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Unit scope: logic modules only. React pages/components are covered by
    // e2e later; they are not mounted here.
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/lib/**/*.{ts,tsx}", "src/hooks/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.*", "src/test/**"],
    },
  },
});
