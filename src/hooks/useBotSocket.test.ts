import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getAuthTokenMock = vi.fn();
vi.mock("@/lib/authToken", () => ({ getAuthToken: () => getAuthTokenMock() }));
vi.mock("@/lib/api", () => ({ WS_BASE_URL: "ws://test/ws" }));

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  url: string;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  close = vi.fn();
  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }
  emitOpen() {
    this.onopen?.(new Event("open"));
  }
  emitMessage(data: unknown) {
    this.onmessage?.({ data: typeof data === "string" ? data : JSON.stringify(data) } as MessageEvent);
  }
  emitClose(code = 1000) {
    this.onclose?.({ code } as CloseEvent);
  }
  emitError() {
    this.onerror?.(new Event("error"));
  }
}

describe("useBotSocket", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    getAuthTokenMock.mockReset();
    MockWebSocket.instances = [];
    vi.stubGlobal("WebSocket", MockWebSocket as unknown as typeof WebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stays idle when botId/enabled missing or no token", async () => {
    getAuthTokenMock.mockReturnValue(null);
    const { useBotSocket } = await import("@/hooks/useBotSocket");
    const { result, rerender } = renderHook(
      ({ id, enabled }) => useBotSocket(id, enabled),
      { initialProps: { id: undefined as string | undefined, enabled: true } }
    );
    expect(result.current.state).toBe("idle");
    expect(MockWebSocket.instances).toHaveLength(0);

    rerender({ id: "bot-1", enabled: false });
    expect(result.current.state).toBe("idle");

    rerender({ id: "bot-1", enabled: true });
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it("connects, receives updates/errors, and ignores non-json", async () => {
    getAuthTokenMock.mockReturnValue("tok");
    const { useBotSocket } = await import("@/hooks/useBotSocket");
    const { result } = renderHook(() => useBotSocket("bot-1", true));

    expect(result.current.state).toBe("connecting");
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].url).toBe("ws://test/ws/bot/bot-1/?token=tok");

    act(() => {
      MockWebSocket.instances[0].emitOpen();
    });
    expect(result.current.state).toBe("open");

    act(() => {
      MockWebSocket.instances[0].emitMessage({ type: "bot_update", data: { pnl: 1 } });
    });
    expect(result.current.lastUpdate).toEqual({ pnl: 1 });
    expect(result.current.lastError).toBeNull();

    act(() => {
      MockWebSocket.instances[0].emitMessage({ type: "bot_update" });
    });
    expect(result.current.lastUpdate).toEqual({});

    act(() => {
      MockWebSocket.instances[0].emitMessage({ type: "error", message: "boom" });
    });
    expect(result.current.lastError).toBe("boom");

    act(() => {
      MockWebSocket.instances[0].emitMessage({ type: "error" });
    });
    expect(result.current.lastError).toBe("Socket error");

    act(() => {
      MockWebSocket.instances[0].emitMessage("not-json");
      MockWebSocket.instances[0].emitError();
    });
    expect(result.current.lastError).toBe("Socket error");
  });

  it("retries on abnormal close and stops on permanent close", async () => {
    getAuthTokenMock.mockReturnValue("tok");
    const { useBotSocket } = await import("@/hooks/useBotSocket");
    const { result, unmount } = renderHook(() => useBotSocket("bot-1", true));

    act(() => {
      MockWebSocket.instances[0].emitClose(1006);
    });
    expect(result.current.state).toBe("closed");
    expect(MockWebSocket.instances).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(MockWebSocket.instances).toHaveLength(2);

    act(() => {
      MockWebSocket.instances[1].emitClose(4001);
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(MockWebSocket.instances).toHaveLength(2);

    unmount();
    expect(MockWebSocket.instances[1].close).toHaveBeenCalled();
  });
});
