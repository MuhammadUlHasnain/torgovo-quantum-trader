import { useEffect, useRef, useState } from "react";
import { WS_BASE_URL } from "@/lib/api";
import { getAuthToken } from "@/lib/authToken";

export type BotSocketState = "idle" | "connecting" | "open" | "closed";

/**
 * Live feed for a signal bot over Django Channels.
 *
 * Backend (`apps/trading/consumers.py:20`) authenticates with `?token=<access>`,
 * enforces SignalBot ownership, and pushes `{type:"bot_update", data:{...}}`
 * frames. Close codes 4001 (bad token) and 4003 (not your bot) are permanent —
 * retrying cannot fix them, so the hook stops instead of looping.
 */
export function useBotSocket(botId: string | undefined, enabled = true) {
  const [state, setState] = useState<BotSocketState>("idle");
  const [lastUpdate, setLastUpdate] = useState<Record<string, unknown> | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!botId || !enabled) {
      setState("idle");
      return;
    }
    const token = getAuthToken();
    if (!token) return;

    let disposed = false;
    let attempt = 0;
    let retryTimer: number | undefined;

    const connect = () => {
      if (disposed) return;
      setState("connecting");
      const url = `${WS_BASE_URL}/bot/${botId}/?token=${encodeURIComponent(token)}`;
      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.onopen = () => {
        attempt = 0;
        setState("open");
        setLastError(null);
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === "bot_update") {
            setLastUpdate(msg.data ?? {});
            setLastError(null);
          } else if (msg?.type === "error") {
            setLastError(String(msg.message ?? "Socket error"));
          }
        } catch {
          /* ignore non-JSON frames */
        }
      };

      socket.onclose = (event) => {
        setState("closed");
        if (disposed || event.code === 4001 || event.code === 4003) return;
        attempt = Math.min(attempt + 1, 5);
        retryTimer = window.setTimeout(connect, 1000 * attempt);
      };

      socket.onerror = () => {
        /* onclose drives the retry */
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [botId, enabled]);

  return { state, lastUpdate, lastError };
}
