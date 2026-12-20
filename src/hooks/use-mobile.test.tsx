import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

let changeCb: (() => void) | null = null;
let addEventListener: ReturnType<typeof vi.fn>;
let removeEventListener: ReturnType<typeof vi.fn>;

function setWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
}

beforeEach(() => {
  changeCb = null;
  addEventListener = vi.fn((_: string, cb: () => void) => {
    changeCb = cb;
  });
  removeEventListener = vi.fn();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, media: "", addEventListener, removeEventListener }))
  );
  setWidth(1024);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useIsMobile", () => {
  // Imported lazily so the stubs above are in place before module use.
  const load = () => import("@/hooks/use-mobile");

  it("reports desktop widths as not mobile", async () => {
    const { useIsMobile } = await load();
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it.each([
    [767, true],
    [768, false],
    [375, true],
  ])("classifies %ipx as mobile=%s", async (width, expected) => {
    setWidth(width);
    const { useIsMobile } = await load();
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(expected);
  });

  it("reacts to media-query change events", async () => {
    const { useIsMobile } = await load();
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);

    act(() => {
      setWidth(500);
      changeCb?.();
    });
    expect(result.current).toBe(true);

    act(() => {
      setWidth(1200);
      changeCb?.();
    });
    expect(result.current).toBe(false);
  });

  it("removes the listener on unmount", async () => {
    const { useIsMobile } = await load();
    const { unmount } = renderHook(() => useIsMobile());

    unmount();

    expect(addEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
  });
});
