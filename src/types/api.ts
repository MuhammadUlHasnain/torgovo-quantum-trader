// Backend contract types — mirrors the Torgovo Frontend Integration Brief §14.4.
// IDs are opaque strings. Decimals are strings.

export interface PaginatedResponse<T> { count: number; next: string | null; previous: string | null; results: T[]; }

export interface ApiErrorEnvelope {
  error: { code: string; message: string; details?: unknown; field_errors?: Record<string, string[]> } | string;
  timestamp?: string;
}

// ---------- Users / auth ----------
export interface UserProfile {
  subscription_plan: string; subscription_plan_display: string;
  max_bots_allowed: number; timezone: string;
  trading_preferences: Record<string, unknown>;
  demo_trading_enabled: boolean;
  email_notifications: boolean; sms_notifications: boolean; push_notifications: boolean;
  is_subscription_active: boolean;
  referral_code: string;
  total_trades_executed: number; total_volume_traded: number;
}

export interface User {
  id: string; email: string; username?: string;
  first_name: string; last_name: string; full_name: string;
  phone_number: string;
  is_email_verified: boolean; is_phone_verified: boolean;
  two_factor_enabled: boolean; is_staff?: boolean;
  date_joined: string; last_login: string; timezone: string;
  email_notifications?: boolean; sms_notifications?: boolean; push_notifications?: boolean;
  profile?: UserProfile;
}

export interface AuthTokens { access_token: string; refresh_token: string; }

export interface LoginRequest { email: string; password: string; }
export interface LoginResponse { user: User; tokens: AuthTokens; message: string; }

export interface RegistrationRequest {
  first_name: string; last_name: string; email: string; username: string;
  password: string; password_confirm: string; phone_number: string;
  referral_code?: string; terms_accepted: boolean; privacy_policy_accepted: boolean;
}
export interface RegisterResponse extends LoginResponse { verification_sent: boolean; }
export interface RefreshResponse extends AuthTokens { message: string; }

// ---------- Bots ----------
export type BotCategory = "webhook" | "grid" | "martingale" | "quantum_ai";
export type BotStatus = "idle" | "running" | "paused" | "stopped" | "error";

export interface BotBase {
  id: string; user: string; bot_name: string;
  category: BotCategory;
  exchange: string; trading_pair: string;
  status: BotStatus; is_active: boolean;
  total_trades: number; successful_trades: number;
  total_profit_loss: string;
  take_profit_percent: string; stop_loss_percent: string;
  max_position_size: string;
  started_at: string | null; stopped_at: string | null;
  created_at: string; updated_at: string;
}
export interface SignalBot extends BotBase {
  webhook_id: string; webhook_url: string; secret_key: string;
  default_amount: string; last_triggered: string | null;
}
export interface GridBot extends Omit<BotBase, "take_profit_percent" | "stop_loss_percent"> {
  base_amount: string;
  favor_levels: number; against_levels: number;
  level_spacing_percent: string;
  current_grid_level: number; total_invested: string;
  is_running: boolean; subscription: string | null;
  exchange_name: string;
  favor_level_qty: number; against_level_qty: number;
  favor_level_difference: number; against_level_difference: number;
  take_profit_percent: number; stop_loss_percent: number; amount_type: string;
}
export interface MartingaleBot extends BotBase {
  base_amount: string;
  favor_levels: number; against_levels: number;
  level_spacing_percent: string; multiplier_factor: string;
  current_level: number; consecutive_losses: number;
  is_running: boolean; subscription: string | null;
  exchange_name: string;
}

export interface Order {
  id: string; user: string; pair: string;
  /** "" when the wire omits the side; see src/lib/orders.ts. */
  side: "BUY" | "SELL" | "";
  category: string; order_type: string;
  quantity: number; price: number; exchange: string;
  /** Spot lifecycle (pending/executed/cancelled/failed) or bot lifecycle
   *  (open/closed) — both are passed through lowercased by the adapter. */
  status: "pending" | "executed" | "cancelled" | "failed" | "open" | "closed" | "";
  signal_bot: string | null; grid_bot: string | null;
  martingale_bot: string | null; investor_portfolio: string | null;
  description: string; details: Record<string, unknown>; created_at: string;
}

// ---------- Exchanges ----------
/** Exchanges the backend supports today. */
export const SUPPORTED_EXCHANGES = ["binance", "bybit", "okx", "mexc", "alpaca", "coinbase"] as const;
/** Shown in the UI as "Coming soon". */
export const COMING_SOON_EXCHANGES = ["kucoin", "bitget"] as const;
export type ExchangeName = (typeof SUPPORTED_EXCHANGES)[number];

export interface ExchangeCredentials {
  id: string; user: string; exchange_name: string;
  api_key: string; // masked
  is_testnet: boolean; is_active: boolean;
  permissions: string[]; notes: string; created_at: string;
}
export interface CreateCredentialsRequest {
  exchange_name: string; api_key: string; secret_key: string; passphrase?: string; is_testnet?: boolean;
}
export interface Exchange {
  id?: string; name: string; display_name: string;
  is_active: boolean; supports_testnet: boolean;
  supported_features: string[]; rate_limit_per_minute?: number;
  fee_rates: Record<string, unknown>;
}
export interface TradingPair {
  id: string; exchange: string; symbol: string;
  base_currency: string; quote_currency: string;
  price_precision: number; quantity_precision: number;
  min_quantity: string; is_active: boolean;
}

// ---------- Plans / subscriptions ----------
export interface SubscriptionPlan {
  id: string; name: string; slug: string; description: string;
  price_monthly: string; price_yearly: string;
  annual_discount_pct: number; sort_order: number;
  max_bots_allowed: number; max_webhooks_allowed: number;
  bot_types: string[]; market: "spot" | "spot_futures";
  max_signals_per_month: number; max_exchanges: number;
  features: Record<string, unknown>; is_active: boolean; trial_days: number;
}
export interface BotSubscription {
  id: string; user: string; plan: SubscriptionPlan;
  status: "pending_payment" | "pending_approval" | "active" | "expired" | "rejected";
  payment_screenshot: string | null;
  payment_transaction_hash: string; payment_blockchain: string;
  exchange_name: string;
  started_at: string | null; expires_at: string | null; is_expired: boolean;
}

// ---------- Payments ----------
export interface UserBalance { id: string; user: string; currency: string; available: string; hold: string; }
export interface BalanceSummary { total_usdt_value: string; balances: UserBalance[]; }
export interface InvestorDeposit {
  id: string; user: string; bot_name: string;
  amount: string; currency: string;
  status: "pending" | "approved" | "rejected";
  blockchain: string; transaction_hash: string; from_address: string; created_at: string;
}
export interface QuantumLock {
  id: string; user: string; fund: string; name: string;
  amount: string; lock_days: number; term_number: number;
  status: "active" | "cancelled" | "closed";
  starts_at: string; matures_at: string; credited_term: number;
  profit_credited_total: string; withdrawn_total: string;
  deposit: string | null; subscription: string | null;
}
export interface QuantumWithdrawalRequest {
  id: string; user: string; lock: string;
  amount_requested: string; status: "pending" | "approved" | "rejected";
  admin_entered_payout: string | null; admin_notes: string | null;
  decided_at: string | null; requested_at: string;
}
export interface WithdrawalRequest {
  id: string; user: string; amount: string; currency: string;
  blockchain: string; to_address: string;
  status: "pending" | "processing" | "completed" | "rejected" | "cancelled";
  network_fee: string; processing_fee: string; total_amount: string;
  is_flagged: boolean; created_at: string;
}
export interface PaymentTransaction {
  id: string; user: string;
  transaction_type: "deposit" | "withdrawal" | "quantum_ai_payout" | "referral_bonus" | "subscription";
  amount: string; currency: string;
  status: "pending" | "completed" | "failed";
  description: string; created_at: string;
}

// ---------- Referrals ----------
export interface ReferralStats {
  referral_code: string; total_referrals: number;
  total_bonus_usdt: string; referral_link: string;
  reward_model: "commission" | "referee_discount";
  commission_pct: string | null;
  commission_pending_usd: string; commission_paid_usd: string;
  payout_minimum_usd: string;
  referee_discount_pct: string | null;
  has_pending_payout_request: boolean;
}
export interface PayoutRequestRow {
  id: string; amount_requested: string;
  status: "pending" | "approved" | "rejected";
  admin_entered_payout: string | null; admin_notes: string | null;
  decided_at: string | null; requested_at: string;
  // Present on the staff list (payments/admin/payout-requests/).
  user?: string; user_email?: string;
  decided_by?: string | null; decided_by_email?: string | null;
}

// ---------- Trading presets & indicator feed ----------
export type StrategyKind = "quantum_ai" | "grid" | "martingale" | "signal";
export interface StrategyConfig {
  id: string; name: string; strategy: StrategyKind;
  default_parameters: Record<string, unknown>;
  description: string; is_active: boolean;
}
export interface TechnicalIndicatorRow {
  id: string; indicator_type: "EMA" | "RSI" | "MACD" | "BB";
  exchange_name: string; pair: string;
  values: Record<string, unknown>;
  color: string | null; prev_color: string | null;
  triggered_at: string | null; created_at: string;
}

// ---------- Admin ----------
/** Admin KPI payload — field set is backend-defined; render known keys defensively. */
export type AdminDashboardStats = Record<string, unknown>;
export type AdminUser = User & { is_active?: boolean; is_restricted?: boolean };
export interface AdminSendEmailRequest { subject: string; message: string; recipients?: string[]; send_to_all?: boolean; }

// ---------- 2FA / verification (§2.4) ----------
export interface TwoFactorSetupResponse { secret: string; otpauth_uri: string; }
export interface DeactivateResponse { message: string; sessions_revoked: number; }

// ---------- Trading app (§6.2) ----------
export interface ExchangeListResponse { success: boolean; data: Exchange[]; }
export interface ExchangeSymbolsResponse { success: boolean; exchange: string; symbols: string[]; }

// ---------- Subscriptions (§4) ----------
export interface PlanListResponse { plans: SubscriptionPlan[]; }
export type BillingCycle = "monthly" | "quarterly" | "yearly";
/** my-subscription/ is always 200: either a flat subscription object or {"subscription": null}. */
export type MySubscriptionResponse = BotSubscription | { subscription: BotSubscription | null };
export interface BotUsage {
  signals_used_this_month: number;
  monthly_signal_limit: number;
  [key: string]: unknown;
}
export interface TelegramSubscribeRequest {
  plan_id: string;
  telegram_handle: string;
  billing_cycle?: BillingCycle;
  payment_transaction_hash?: string;
  payment_blockchain?: string;
}

// ---------- Payment codes (§8, G2/FR A3) ----------
export interface PaymentCoin {
  id: string;
  coin: string;
  chain: string;
  deposit_address: string | null;
  network_fee: string;
  [key: string]: unknown;
}
export interface PaymentQuote {
  coin: PaymentCoin;
  fiat_amount: string;
  rate: string;
  crypto_amount: string;
  expires_at: string;
  is_expired: boolean;
}
export interface PaymentCode {
  code: string;
  fiat_amount: string;
  status: "awaiting_payment" | "submitted" | "approved" | "rejected";
  quote_window_expires_at?: string;
  coin?: PaymentCoin;
  quote?: PaymentQuote;
  locked_rate?: string | null;
  locked_crypto_amount?: string | null;
  order_kind?: "telegram_signal" | "bot";
  plan_id?: string;
  billing_cycle?: BillingCycle;
  created_at?: string;
  [key: string]: unknown;
}
export interface CreatePaymentCodeRequest {
  order_kind: "telegram_signal" | "bot";
  plan_id: string;
  billing_cycle?: BillingCycle;
}


// ---------- Loose / partially-documented shapes ----------
/** Escape hatch for responses whose payload is not yet formally specified. */
export type LooseObject = Record<string, unknown>;

/** Wallet row used by /payments/ and /exchanges/ blockchain-address endpoints. */
export interface BlockchainAddress {
  id?: string;
  coin?: string;
  coin_type?: string;
  blockchain?: string;
  chain?: string;
  address?: string;
  deposit_address?: string | null;
  [key: string]: unknown;
}

export interface AdminChannel {
  id?: string;
  name?: string;
  channel_id?: string;
  description?: string;
  /** Not in the serializer today; the list badge falls back to "active". */
  status?: string;
  created_at?: string;
  [key: string]: unknown;
}

/** Per-bot-type bucket inside /users/admin/bots/overview/ `by_type`. */
export interface AdminBotTypeStats {
  total: number;
  active: number;
  running: number;
  exchanges?: Record<string, number>;
  /** Present on `quantum_ai` only. */
  total_deposited?: number;
  total_profit_loss?: number;
  [key: string]: unknown;
}

/**
 * /users/admin/bots/overview/ — a single OBJECT, not a list.
 * Mirrors apps/users/views.py::admin_bots_overview.
 */
export interface AdminBotsOverview {
  total_bots: number;
  running_bots: number;
  total_users: number;
  daily_trades: number;
  platform_volume: number;
  by_type: {
    webhook_alerts: AdminBotTypeStats;
    grid_bots: AdminBotTypeStats;
    martingale_bots: AdminBotTypeStats;
    quantum_ai: AdminBotTypeStats;
  };
  by_exchange: Record<string, number>;
  [key: string]: unknown;
}

/**
 * /users/admin/trade-logs/ rows — `OrderSerializer` over the legacy
 * `BotOrder` model, so field names stay capitalised on the wire.
 */
export interface AdminTradeLogRow {
  id?: string;
  Time?: string;
  user?: string | null;
  user_info?: LooseObject | null;
  Pair?: string | null;
  PairConfig?: number | null;
  Indicators?: number | null;
  Side?: string | null;
  Category?: string | null;
  Order_type?: string | null;
  Quantity?: string | number | null;
  Price?: string | number | null;
  Exchange?: string | null;
  Take_Profit?: string | number | null;
  Stop_Loss?: string | number | null;
  Description?: string | null;
  Details?: unknown;
  signal_bot?: string | null;
  grid_bot?: string | null;
  martingale_bot?: string | null;
  quantum_ai_investment?: string | null;
  signal_bot_info?: LooseObject | null;
  grid_bot_info?: LooseObject | null;
  martingale_bot_info?: LooseObject | null;
  quantum_ai_info?: LooseObject | null;
  [key: string]: unknown;
}

/** /bots/pair-configs/ rows — fields not consumed by the dashboard yet. */
export interface BotPairConfig { [key: string]: unknown; }
/** /subscriptions/signals/ rows. */
export interface SignalRow { [key: string]: unknown; }
/** /subscriptions/signal-results/ rows. */
export interface SignalResultRow { [key: string]: unknown; }
/** Public /subscriptions/channels/ rows. */
export interface ChannelRow { [key: string]: unknown; }
/** /investments/positions/ rows. */
export interface Position { [key: string]: unknown; }
/** /analytics/exchanges/ and /trading/status/ — untyped payloads. */
export interface TradingStatus { [key: string]: unknown; }

// ---------- Analytics (§10) ----------
export interface AnalyticsTrendPoint {
  date?: string;
  total?: number | string;
  count?: number | string;
  [key: string]: unknown;
}
export interface AnalyticsCurrencyRow {
  currency?: string;
  total?: number | string;
  count?: number | string;
  [key: string]: unknown;
}
export interface AnalyticsPairRow {
  pair?: string;
  volume?: number | string;
  count?: number | string;
  [key: string]: unknown;
}
export interface AnalyticsRevenue {
  net_revenue?: number | string;
  total_deposits?: number | string;
  total_withdrawals?: number | string;
  currency_breakdown?: AnalyticsCurrencyRow[];
  [key: string]: unknown;
}
export interface AnalyticsFinancial {
  revenue?: AnalyticsRevenue;
  deposit_trend?: AnalyticsTrendPoint[];
  withdrawal_trend?: AnalyticsTrendPoint[];
  currency_breakdown?: AnalyticsCurrencyRow[];
  [key: string]: unknown;
}
export interface AnalyticsTrading {
  total_orders?: number | string;
  /** Orders with a non-null Realized_PnL (closed trades) in the period. */
  closed_orders?: number | string;
  /** Closed trades with Realized_PnL > 0. */
  winning_orders?: number | string;
  /** winning_orders / closed_orders * 100, already rounded by the backend. */
  win_rate?: number | string;
  /** Sum of Realized_PnL across closed trades. */
  realized_pnl_total?: number | string;
  strategy_breakdown?: Record<string, number | string>;
  top_pairs?: AnalyticsPairRow[];
  side_distribution?: Array<{ side?: string; count?: number | string; [key: string]: unknown }>;
  [key: string]: unknown;
}
export interface AnalyticsUsers {
  total_users?: number | string;
  active_users?: {
    dau?: number | string;
    wau?: number | string;
    mau?: number | string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
export interface AnalyticsExchanges {
  period_days?: number;
  exchange_volume?: Array<{
    exchange?: string;
    total_orders?: number | string;
    total_volume?: number | string;
    avg_quantity?: number | string;
    [key: string]: unknown;
  }>;
  exchange_pairs?: Record<string, Array<{ pair?: string; count?: number | string; volume?: number | string }>>;
  /** Keys: <exchange>, <exchange>_grid, <exchange>_martingale. */
  active_bots_per_exchange?: Record<string, number>;
  [key: string]: unknown;
}
