import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// jsdom 25 on Node 26 does not expose Storage, and Node's own experimental
// `localStorage` global resolves to `undefined`. Install a minimal in-memory
// Storage on both `window` and `globalThis` so app code using bare
// `localStorage`/`sessionStorage` behaves as it does in a browser.
class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length() {
    return this.data.size;
  }

  clear() {
    this.data.clear();
  }

  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }

  key(index: number) {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.data.delete(key);
  }

  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
}

for (const key of ["localStorage", "sessionStorage"] as const) {
  if (!window[key]) {
    const storage = new MemoryStorage();
    Object.defineProperty(window, key, { value: storage, configurable: true });
    Object.defineProperty(globalThis, key, { value: storage, configurable: true, writable: true });
  }
}

// Unmount rendered hooks/components between tests (globals are disabled, so
// RTL's automatic cleanup cannot register itself).
afterEach(() => {
  cleanup();
});
