import { describe, expect, it } from "vitest";

import { normalizeOrder, normalizeOrderPage } from "@/lib/orders";

/**
 * Contract tests for the order wire adapter. Two producers feed these rows:
 * the investments serializers (Capitalized keys) and the bot serializers
 * (mixed keys + open/closed lifecycle). Both must land on the lowercase model.
 */
describe("normalizeOrder", () => {
  it("maps the investments wire shape (Capitalized keys)", () => {
    const order = normalizeOrder({
      id: "ord-1",
      user: "user-1",
      pair: "BTC/USDT",
      Side: "Buy",
      category: "spot",
      order_type: "LIMIT",
      quantity: "0.5",
      Price: "65000.50",
      exchange_name: "binance",
      status: "EXECUTED",
      Description: "manual entry",
      Details: { fee: "1.2" },
      created_at: "2026-10-27T10:00:00Z",
      Time: "2026-10-27T10:00:00Z",
    });

    expect(order).toMatchObject({
      id: "ord-1",
      user: "user-1",
      pair: "BTC/USDT",
      side: "BUY",
      category: "spot",
      order_type: "LIMIT",
      quantity: 0.5,
      price: 65000.5,
      exchange: "binance",
      status: "executed",
      description: "manual entry",
      details: { fee: "1.2" },
      created_at: "2026-10-27T10:00:00Z",
    });
  });

  it("maps the bot wire shape (mixed keys, open/closed status, Time only)", () => {
    const order = normalizeOrder({
      id: "bot-ord-1",
      Time: "2026-10-27T11:30:00Z",
      Side: "Sell",
      Pair: "ETH/USDT",
      Order_type: "MARKET",
      Quantity: "2",
      Price: "2600",
      Exchange: { name: "bybit" },
      Status: "closed",
      signal_bot: "bot-abc",
    });

    expect(order).toMatchObject({
      side: "SELL",
      pair: "ETH/USDT",
      order_type: "MARKET",
      quantity: 2,
      price: 2600,
      exchange: "bybit",
      status: "closed",
      created_at: "2026-10-27T11:30:00Z",
      signal_bot: "bot-abc",
    });
  });

  it("accepts nested relation objects for the bot FKs and nulls the rest", () => {
    const order = normalizeOrder({ id: "o", grid_bot: { id: "grid-9" }, martingale_bot: null });

    expect(order.grid_bot).toBe("grid-9");
    expect(order.martingale_bot).toBeNull();
    expect(order.signal_bot).toBeNull();
  });

  it("prefers created_at over Time when both are present", () => {
    const order = normalizeOrder({ created_at: "2026-01-01T00:00:00Z", Time: "2025-01-01T00:00:00Z" });
    expect(order.created_at).toBe("2026-01-01T00:00:00Z");
  });

  it("never emits NaN or undefined for malformed rows", () => {
    const order = normalizeOrder({ quantity: "not-a-number", price: undefined, side: "weird" });

    expect(order.quantity).toBe(0);
    expect(order.price).toBe(0);
    expect(order.side).toBe("");
    expect(order.details).toEqual({});
    expect(order.id).toBe("");
  });

  it("maps the quantum AI investment FK alias", () => {
    expect(normalizeOrder({ quantum_ai_investment: "inv-1" }).investor_portfolio).toBe("inv-1");
  });
});

describe("normalizeOrderPage", () => {
  it("keeps the paginator envelope while normalizing rows", () => {
    const page = normalizeOrderPage({
      count: 2,
      next: "http://api/orders/?page=2",
      previous: null,
      results: [{ id: "1", Side: "Buy" }, { id: "2", Status: "open" }],
    });

    expect(Array.isArray(page)).toBe(false);
    if (Array.isArray(page)) throw new Error("expected paginated shape");
    expect(page.count).toBe(2);
    expect(page.next).toBe("http://api/orders/?page=2");
    expect(page.results.map((o) => o.side)).toEqual(["BUY", ""]);
    expect(page.results[1].status).toBe("open");
  });

  it("normalizes a plain array response unchanged in shape", () => {
    const rows = normalizeOrderPage([{ id: "1", Price: "10" }]);
    expect(rows).toHaveLength(1);
    expect((rows as Array<{ price: number }>)[0].price).toBe(10);
  });

  it("returns [] for a missing body instead of throwing", () => {
    expect(normalizeOrderPage(undefined)).toEqual([]);
  });
});
