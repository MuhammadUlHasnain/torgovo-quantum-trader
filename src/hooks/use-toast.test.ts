import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { reducer, type Action, type State, type ToasterToast } from "@/hooks/use-toast";

const t = (over: Partial<ToasterToast> = {}): ToasterToast => ({ id: "1", open: true, ...over });
const state = (...toasts: ToasterToast[]): State => ({ toasts });

afterEach(() => {
  vi.useRealTimers();
});

describe("toast reducer", () => {
  it("ADD_TOAST keeps at most one toast (newest wins)", () => {
    let s = state();
    s = reducer(s, { type: "ADD_TOAST", toast: t({ id: "a" }) });
    s = reducer(s, { type: "ADD_TOAST", toast: t({ id: "b" }) });
    expect(s.toasts).toHaveLength(1);
    expect(s.toasts[0].id).toBe("b");
  });

  it("UPDATE_TOAST patches only the matching toast", () => {
    const next = reducer(state(t({ id: "a" }), t({ id: "b" })), {
      type: "UPDATE_TOAST",
      toast: { id: "a", title: "updated" },
    });
    expect(next.toasts[0]).toMatchObject({ id: "a", title: "updated" });
    expect(next.toasts[1].title).toBeUndefined();
  });

  it("DISMISS_TOAST with an id closes just that toast", () => {
    vi.useFakeTimers();
    const next = reducer(state(t({ id: "a" }), t({ id: "b" })), {
      type: "DISMISS_TOAST",
      toastId: "a",
    });
    expect(next.toasts).toEqual([
      expect.objectContaining({ id: "a", open: false }),
      expect.objectContaining({ id: "b", open: true }),
    ]);
  });

  it("DISMISS_TOAST without an id closes every toast", () => {
    vi.useFakeTimers();
    const next = reducer(state(t({ id: "a" }), t({ id: "b" })), {
      type: "DISMISS_TOAST",
    });
    expect(next.toasts.every((x) => x.open === false)).toBe(true);
  });

  it("REMOVE_TOAST with an id drops only that toast", () => {
    const next = reducer(state(t({ id: "a" }), t({ id: "b" })), {
      type: "REMOVE_TOAST",
      toastId: "a",
    });
    expect(next.toasts.map((x) => x.id)).toEqual(["b"]);
  });

  it("REMOVE_TOAST without an id clears the list", () => {
    const next = reducer(state(t({ id: "a" }), t({ id: "b" })), {
      type: "REMOVE_TOAST",
    });
    expect(next.toasts).toEqual([]);
  });
});

describe("useToast", () => {
  it("adds, updates and dismisses a toast", async () => {
    // Fresh module state per test (memoryState is module-level).
    vi.resetModules();
    const { useToast } = await import("@/hooks/use-toast");
    const { result } = renderHook(() => useToast());

    expect(result.current.toasts).toEqual([]);

    let handle!: { id: string; dismiss: () => void; update: (p: Partial<ToasterToast>) => void };
    act(() => {
      handle = result.current.toast({ title: "Saved" });
    });

    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0]).toMatchObject({ id: handle.id, title: "Saved", open: true });

    act(() => {
      handle.update({ title: "Updated" });
    });
    expect(result.current.toasts[0].title).toBe("Updated");

    act(() => {
      handle.dismiss();
    });
    expect(result.current.toasts[0].open).toBe(false);
  });

  it("dismisses via onOpenChange and removes toast after timeout", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { useToast } = await import("@/hooks/use-toast");
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({ title: "Hi" });
    });
    expect(result.current.toasts).toHaveLength(1);
    const id = result.current.toasts[0].id;

    act(() => {
      result.current.toasts[0].onOpenChange?.(false);
    });
    expect(result.current.toasts[0].open).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1_000_000);
    });
    expect(result.current.toasts.find((t) => t.id === id)).toBeUndefined();

    act(() => {
      result.current.dismiss();
    });
    expect(result.current.toasts).toEqual([]);
  });
});
