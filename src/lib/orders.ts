import type { Order, PaginatedResponse } from "@/types/api";

/**
 * Wire-to-model normalizer for order payloads.
 *
 * Why this exists: the frontend `Order` model is lowercase snake_case, but the
 * backend serializers do not agree with each other:
 *   - /investments/orders/, /investments/users/my-orders/  -> Capitalized keys
 *     (`Side`, `Price`, `Time`, `pair`, `order_type`, `status`, `exchange_name`,
 *     `created_at`, `Description`, `Details`).
 *   - /bots/orders/ -> mixed keys (`Time`, `Side`, `Pair`, `Order_type`,
 *     `Quantity`, `Price`, `Exchange`, `Status` = open/closed, no `created_at`).
 * Rendering those rows directly produced `undefined` columns in Orders.tsx,
 * BotDetail.tsx, BotManagement.tsx and Withdrawals.tsx.
 *
 * The backend must not change (contract frozen), so every order response is
 * piped through this adapter instead. Both shapes are accepted per field, and
 * the model stays lowercase throughout the app.
 */

type Raw = Record<string, unknown>;

/** Coerce an unknown wire value to a display string ("" when absent). */
function toStr(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/**
 * Foreign keys and duplicate relation fields may arrive as a UUID, as a nested
 * object (`{ id, name, ... }`), or as null. Only the id is meaningful to the UI.
 */
function toId(value: unknown): string {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const nested = value as Raw;
    return toStr(nested.id ?? nested.uuid ?? nested.slug);
  }
  return toStr(value);
}

/** Numbers may be strings on the wire (`"65000.50"`); never emit NaN. */
function toNum(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.parseFloat(toStr(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Exchange is either a plain string (`exchange_name` on investments) or a
 * nested serializer (`Exchange: { name }` on bots). Normalize to the name.
 */
function toExchange(value: unknown): string {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const nested = value as Raw;
    return toStr(nested.name ?? nested.exchange_name ?? nested.slug ?? nested.id);
  }
  return toStr(value);
}

/** `Details` is a free-form dict; keep it an object so callers can read it. */
function toDetails(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Normalize one raw order row into the lowercase `Order` model. */
export function normalizeOrder(raw: Raw): Order {
  // Bot orders report lifecycle as open/closed, spot orders as
  // pending/executed/cancelled/failed — keep both, lowercased.
  const status = toStr(raw.status ?? raw.Status).toLowerCase();
  const side = toStr(raw.side ?? raw.Side).toUpperCase();

  return {
    id: toStr(raw.id),
    user: toId(raw.user),
    pair: toStr(raw.pair ?? raw.Pair),
    // Widened union on the model: "" when the wire omits it.
    side: (side === "BUY" || side === "SELL" ? side : "") as Order["side"],
    category: toStr(raw.category),
    order_type: toStr(raw.order_type ?? raw.Order_type),
    quantity: toNum(raw.quantity ?? raw.Quantity),
    price: toNum(raw.price ?? raw.Price),
    exchange: toExchange(raw.exchange_name ?? raw.Exchange ?? raw.exchange),
    status: status as Order["status"],
    signal_bot: toId(raw.signal_bot) || null,
    grid_bot: toId(raw.grid_bot) || null,
    martingale_bot: toId(raw.martingale_bot) || null,
    investor_portfolio:
      toId(raw.investor_portfolio ?? raw.quantum_ai_investment) || null,
    description: toStr(raw.description ?? raw.Description),
    details: toDetails(raw.details ?? raw.Details),
    // Bot orders carry only `Time`; keep "" rather than a fake epoch.
    created_at: toStr(raw.created_at ?? raw.Time),
  };
}

/**
 * Normalize a list response, preserving its envelope: paginated payloads keep
 * `count`/`next`/`previous` (so paginators keep working) and plain arrays stay
 * arrays.
 */
export function normalizeOrderPage(
  data: PaginatedResponse<Raw> | Raw[] | null | undefined,
): PaginatedResponse<Order> | Order[] {
  if (Array.isArray(data)) return data.map(normalizeOrder);
  if (data && Array.isArray(data.results)) {
    return { ...data, results: data.results.map(normalizeOrder) };
  }
  // Defensive default for an unexpected empty body.
  return [];
}
