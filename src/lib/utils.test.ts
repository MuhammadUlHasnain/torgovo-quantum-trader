import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("joins plain class names", () => {
    expect(cn("px-2", "text-sm")).toBe("px-2 text-sm");
  });

  it("lets later Tailwind classes win conflicts", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
  });

  it("ignores false, null and undefined entries", () => {
    // A variable (not a literal) keeps the test honest without tripping lint.
    const no = false;
    expect(cn("a", no && "b", undefined, null, "c")).toBe("a c");
  });

  it("supports the object form", () => {
    expect(cn({ a: true, b: false }, "c")).toBe("a c");
  });

  it("supports arrays of classes", () => {
    expect(cn(["a", ["b", false, "c"]])).toBe("a b c");
  });
});
