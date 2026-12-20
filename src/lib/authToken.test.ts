import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAuthToken,
  getAuthToken,
  getRefreshToken,
  setAuthToken,
  setRefreshToken,
  setTokens,
} from "./authToken";

const ACCESS_KEY = "authToken";
const REFRESH_KEY = "refreshToken";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  clearAuthToken();
  vi.restoreAllMocks();
});

describe("authToken", () => {
  it("returns null when nothing is stored", () => {
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it("stores tokens in memory and sessionStorage, never localStorage", () => {
    setTokens("acc", "ref");
    expect(getAuthToken()).toBe("acc");
    expect(getRefreshToken()).toBe("ref");
    expect(sessionStorage.getItem(ACCESS_KEY)).toBe("acc");
    expect(sessionStorage.getItem(REFRESH_KEY)).toBe("ref");
    expect(localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(localStorage.getItem(REFRESH_KEY)).toBeNull();
  });

  it("survives a reload via sessionStorage", () => {
    sessionStorage.setItem(ACCESS_KEY, "persisted");
    expect(getAuthToken()).toBe("persisted");
  });

  it("migrates legacy localStorage tokens and removes them", () => {
    localStorage.setItem(ACCESS_KEY, "legacy-acc");
    expect(getAuthToken()).toBe("legacy-acc");
    expect(localStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(sessionStorage.getItem(ACCESS_KEY)).toBe("legacy-acc");
  });

  it("clearAuthToken wipes memory, sessionStorage and localStorage", () => {
    sessionStorage.setItem(ACCESS_KEY, "a");
    sessionStorage.setItem(REFRESH_KEY, "r");
    localStorage.setItem(ACCESS_KEY, "a");
    localStorage.setItem(REFRESH_KEY, "r");
    setTokens("mem-a", "mem-r");
    clearAuthToken();
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(sessionStorage.getItem(ACCESS_KEY)).toBeNull();
    expect(sessionStorage.getItem(REFRESH_KEY)).toBeNull();
  });

  it("overwriting a token replaces the persisted value", () => {
    setAuthToken("first");
    setAuthToken("second");
    expect(getAuthToken()).toBe("second");
    expect(sessionStorage.getItem(ACCESS_KEY)).toBe("second");
    setRefreshToken("r2");
    expect(getRefreshToken()).toBe("r2");
  });

  it("tolerates storage read errors", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("boom"); });
    expect(getAuthToken()).toBeNull();
  });

  it("tolerates storage write/remove errors", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("boom"); });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("boom"); });
    expect(() => setAuthToken("x")).not.toThrow();
    expect(() => clearAuthToken()).not.toThrow();
  });
});
