import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gsapMocks = vi.hoisted(() => {
  const to = vi.fn((_target: unknown, vars: Record<string, unknown>) => {
    if (typeof vars.onUpdate === "function") vars.onUpdate();
    return { kill: vi.fn() };
  });
  const from = vi.fn(() => ({ kill: vi.fn() }));
  const context = vi.fn((fn: () => void) => {
    fn();
    return { revert: vi.fn() };
  });
  const registerPlugin = vi.fn();
  return { to, from, context, registerPlugin, gsap: { to, from, context, registerPlugin } };
});
const scrollTrigger = vi.hoisted(() => ({}));

vi.mock("gsap", () => ({ gsap: gsapMocks.gsap }));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: scrollTrigger }));

function setReducedMotion(value: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: value && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("useScrollAnimations", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    setReducedMotion(false);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("respects reduced motion (no gsap animations)", async () => {
    setReducedMotion(true);
    const mod = await import("@/hooks/useScrollAnimations");
    const C = () => {
      const p = mod.useParallax();
      const r = mod.useScrollReveal();
      const c = mod.useCountUp(10);
      const t = mod.useTiltOnHover();
      const m = mod.useMagneticButton();
      const h = mod.useCharacterReveal();
      const f = mod.useFloating();
      return React.createElement("div", null,
        React.createElement("div", { ref: p }),
        React.createElement("div", { ref: r }, React.createElement("span")),
        React.createElement("p", { ref: c }),
        React.createElement("div", { ref: t }),
        React.createElement("button", { ref: m }),
        React.createElement("h1", { ref: h }, "Hi"),
        React.createElement("div", { ref: f }),
      );
    };
    render(React.createElement(C));
    expect(gsapMocks.to).not.toHaveBeenCalled();
    expect(gsapMocks.from).not.toHaveBeenCalled();
  });

  it("runs parallax, reveal, countUp, floating, progress animations", async () => {
    const mod = await import("@/hooks/useScrollAnimations");
    const C = () => {
      const p = mod.useParallax(1);
      const r1 = mod.useScrollReveal();
      const r2 = mod.useScrollReveal({ stagger: 0.2, blur: 4, y: 40, scale: 0.9, duration: 1, delay: 0.1 });
      const cInt = mod.useCountUp(100, 1);
      const cFloat = mod.useCountUp("12.5%", 1);
      const cNaN = mod.useCountUp("abc", 1);
      const f = mod.useFloating(8, 2);
      const s = mod.useScrollProgress();
      return React.createElement("div", null,
        React.createElement("div", { ref: p, "data-testid": "p" }),
        React.createElement("div", { ref: r1, "data-testid": "r1" }, "single"),
        React.createElement("div", { ref: r2, "data-testid": "r2" }, React.createElement("span"), React.createElement("span")),
        React.createElement("p", { ref: cInt }),
        React.createElement("p", { ref: cFloat }),
        React.createElement("p", { ref: cNaN }),
        React.createElement("div", { ref: f }),
        React.createElement("div", { ref: s }),
      );
    };
    render(React.createElement(C));
    expect(gsapMocks.context).toHaveBeenCalled();
    expect(gsapMocks.to).toHaveBeenCalled();
    expect(gsapMocks.from).toHaveBeenCalled();
  });

  it("tilt and magnetic respond to mouse events", async () => {
    const mod = await import("@/hooks/useScrollAnimations");
    const C = () => {
      const t = mod.useTiltOnHover(5);
      const m = mod.useMagneticButton();
      return React.createElement("div", null,
        React.createElement("div", { ref: t, "data-testid": "tilt" }),
        React.createElement("button", { ref: m, "data-testid": "mag" }),
      );
    };
    const { getByTestId } = render(React.createElement(C));
    const tilt = getByTestId("tilt");
    const mag = getByTestId("mag");
    vi.spyOn(tilt, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    vi.spyOn(mag, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);

    fireEvent.mouseMove(tilt, { clientX: 75, clientY: 25 });
    fireEvent.mouseLeave(tilt);
    fireEvent.mouseMove(mag, { clientX: 80, clientY: 30 });
    fireEvent.mouseLeave(mag);
    expect(gsapMocks.to).toHaveBeenCalled();
  });

  it("character reveal wraps chars and cleans up", async () => {
    const mod = await import("@/hooks/useScrollAnimations");
    const C = () => {
      const h = mod.useCharacterReveal();
      return React.createElement("h1", { ref: h, "data-testid": "h" }, "Hello world");
    };
    const { getByTestId, unmount } = render(React.createElement(C));
    const h = getByTestId("h");
    expect(h.querySelectorAll(".char-reveal").length).toBeGreaterThan(0);
    expect(gsapMocks.to).toHaveBeenCalled();
    unmount();
  });
});
