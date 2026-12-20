// Endpoint wrappers per the Torgovo Frontend Integration Brief.
// Paths are relative to API_BASE_URL (/api). All HTTP goes through src/lib/api.ts.
import { api } from "./api";
import { clearAuthToken, getRefreshToken, setTokens } from "./authToken";
import { normalizeOrderPage } from "./orders";
import type {
  AdminBotsOverview, AdminChannel, AdminDashboardStats, AdminSendEmailRequest, AdminTradeLogRow,
  AdminUser, AnalyticsExchanges, AnalyticsFinancial, AnalyticsTrading, AnalyticsUsers,
  BillingCycle, BlockchainAddress, BotSubscription,
  BotPairConfig, BotUsage, ChannelRow, CreateCredentialsRequest, CreatePaymentCodeRequest, DeactivateResponse, Exchange,
  ExchangeCredentials, ExchangeListResponse, ExchangeSymbolsResponse, GridBot, InvestorDeposit,
  LoginRequest, LoginResponse, LooseObject, MartingaleBot, MySubscriptionResponse, Order,
  PaginatedResponse, Position, SignalResultRow, SignalRow, TradingPair, TradingStatus,
  PaymentCode, PaymentCoin, PaymentTransaction, PlanListResponse, PayoutRequestRow,
  QuantumLock, QuantumWithdrawalRequest, RegisterResponse, ReferralStats, SignalBot,
  RegistrationRequest, StrategyConfig, SubscriptionPlan, TechnicalIndicatorRow,
  TelegramSubscribeRequest, TwoFactorSetupResponse, User, UserBalance, WithdrawalRequest,
} from "@/types/api";

/** Lists may come paginated or as a plain array — normalize. */
export function asList<T>(data: PaginatedResponse<T> | T[] | { results?: T[] } | { plans?: T[] } | undefined | null): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  const d = data as { results?: T[]; plans?: T[] };
  return d.results ?? d.plans ?? [];
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// ---------- Auth (§2) ----------
export const authApi = {
  async login(body: LoginRequest) {
    const r = await api.post<LoginResponse>("/auth/login/", body);
    setTokens(r.tokens.access_token, r.tokens.refresh_token);
    return r;
  },
  async register(body: RegistrationRequest) {
    const r = await api.post<RegisterResponse>("/auth/register/", body);
    if (r.tokens) setTokens(r.tokens.access_token, r.tokens.refresh_token);
    return r;
  },
  async logout() {
    const refresh_token = getRefreshToken();
    try {
      await api.post("/auth/logout/", refresh_token ? { refresh_token } : {});
    } catch {
      /* session is cleared locally regardless */
    }
    clearAuthToken();
  },
  me: () => api.get<User>("/auth/user/"),
  updateMe: (body: Partial<User>) => api.patch<User>("/auth/user/", body),
  verifyEmail: () => api.post<{ message: string }>("/auth/verify-email/", {}),
  // GET /auth/verify-email/<token>/ (apps/authentication/urls.py:19)
  verifyEmailConfirm: (token: string) =>
    api.get<{ message: string }>(`/auth/verify-email/${token}/`),
  // POST /auth/google/ takes { access_token } (GoogleAuthSerializer)
  async googleAuth(access_token: string) {
    const r = await api.post<{ user: User; tokens: { access_token: string; refresh_token: string }; message: string }>(
      "/auth/google/",
      { access_token }
    );
    setTokens(r.tokens.access_token, r.tokens.refresh_token);
    return r;
  },
  verifyPhone: (phone_number: string) => api.post<{ message: string }>("/auth/verify-phone/", { phone_number }),
  verifyPhoneConfirm: (code: string, phone_number: string) =>
    api.post<{ message: string }>("/auth/verify-phone/confirm/", { code, phone_number }),
  twoFactorSetup: (password: string) => api.post<TwoFactorSetupResponse>("/auth/2fa/setup/", { password }),
  twoFactorConfirm: (code: string) => api.post<{ message: string }>("/auth/2fa/confirm/", { code }),
  twoFactorDisable: (password: string, code: string) =>
    api.post<{ message: string }>("/auth/2fa/disable/", { password, code }),
  changePassword: (old_password: string, new_password: string, new_password_confirm: string) =>
    api.post<{ message: string }>("/auth/change-password/", { old_password, new_password, new_password_confirm }),
  passwordReset: (email: string) => api.post<{ message: string }>("/auth/password-reset/", { email }),
  passwordResetConfirm: (token: string, new_password: string, new_password_confirm: string) =>
    api.post<{ message: string }>("/auth/password-reset/confirm/", { token, new_password, new_password_confirm }),
};

// ---------- Users (§3) ----------
export const usersApi = {
  deactivate: (password: string) => api.post<DeactivateResponse>("/users/deactivate/", { password }),
  exportData: () => api.get<Record<string, unknown>>("/users/export-data/"),
};

// ---------- Admin (§3) ----------
export const adminApi = {
  stats: () => api.get<AdminDashboardStats>("/users/admin/dashboard/stats/"),
  users: (page = 1) => api.get<PaginatedResponse<AdminUser> | AdminUser[]>(`/users/admin/${qs({ page })}`),
  restrictUser: (id: string, body: Record<string, unknown> = {}) => api.post(`/users/admin/users/${id}/restrict/`, body),
  botsOverview: () => api.get<AdminBotsOverview>("/users/admin/bots/overview/"),
  tradeLogs: (page = 1) =>
    api.get<PaginatedResponse<AdminTradeLogRow> | AdminTradeLogRow[]>(`/users/admin/trade-logs/${qs({ page })}`),
  sendEmail: (body: AdminSendEmailRequest) => api.post("/users/admin/emails/send/", body),
  deposits: () => api.get<PaginatedResponse<InvestorDeposit> | InvestorDeposit[]>("/payments/quantum-deposits/"),
  approveDeposit: (id: string) => api.post(`/payments/admin/deposits/${id}/approve/`),
  rejectDeposit: (id: string, reason?: string) => api.post(`/payments/admin/deposits/${id}/reject/`, reason ? { reason } : {}),
  processWithdrawal: (body: Record<string, unknown>) => api.post("/users/admin/withdrawals/process/", body),
  createBlockchainAddress: (body: { coin_type: string; blockchain: string; address: string }) =>
    api.post<{ message: string; address: { id: string; coin_type: string; blockchain: string; address: string } }>(
      "/users/admin/blockchain-addresses/",
      body,
    ),
  // G5 / FR A7 — referral commission payouts (staff list is capped at 200, unpaginated).
  payoutRequests: (status: "pending" | "approved" | "rejected" | "all" = "pending") =>
    api.get<PayoutRequestRow[]>(`/payments/admin/payout-requests/${qs({ status })}`),
  approvePayoutRequest: (id: string, body: { payout_amount: string | number; notes?: string }) =>
    api.post<PayoutRequestRow>(`/payments/admin/payout-requests/${id}/approve/`, body),
  rejectPayoutRequest: (id: string, body: { notes?: string } = {}) =>
    api.post<PayoutRequestRow>(`/payments/admin/payout-requests/${id}/reject/`, body),
  adminChannels: () => api.get<PaginatedResponse<AdminChannel> | AdminChannel[]>("/subscriptions/admin/channels/"),
  createAdminChannel: (body: Record<string, unknown>) => api.post<AdminChannel>("/subscriptions/admin/channels/create/", body),
};

// ---------- Bots (§5) ----------
export const botsApi = {
  signalBots: (page = 1) => api.get<PaginatedResponse<SignalBot> | SignalBot[]>(`/bots/signal-bots/${qs({ page })}`),
  gridBots: (page = 1) => api.get<PaginatedResponse<GridBot> | GridBot[]>(`/bots/grid-bots/${qs({ page })}`),
  martingaleBots: (page = 1) => api.get<PaginatedResponse<MartingaleBot> | MartingaleBot[]>(`/bots/martingale-bots/${qs({ page })}`),
  signalBot: (id: string) => api.get<SignalBot>(`/bots/signal-bots/${id}/`),
  gridBot: (id: string) => api.get<GridBot>(`/bots/grid-bots/${id}/`),
  martingaleBot: (id: string) => api.get<MartingaleBot>(`/bots/martingale-bots/${id}/`),
  createSignalBot: (body: Record<string, unknown>) => api.post<SignalBot>("/bots/signal-bots/", body),
  createGridBot: (body: Record<string, unknown>) => api.post<GridBot>("/bots/grid-bots/", body),
  createMartingaleBot: (body: Record<string, unknown>) => api.post<MartingaleBot>("/bots/martingale-bots/", body),
  deleteSignalBot: (id: string) => api.delete(`/bots/signal-bots/${id}/`),
  /** Signal bots have no start/stop action — `is_active` is the only switch. */
  toggleSignalBotActive: (id: string) =>
    api.post<{ success: boolean; is_active: boolean; message: string }>(`/bots/signal-bots/${id}/toggle_active/`),
  deleteGridBot: (id: string) => api.delete(`/bots/grid-bots/${id}/`),
  deleteMartingaleBot: (id: string) => api.delete(`/bots/martingale-bots/${id}/`),
  gridStart: (botId: string) => api.post(`/bots/grid/${botId}/start/`),
  gridStop: (botId: string) => api.post(`/bots/grid/${botId}/stop/`),
  martingaleStart: (botId: string) => api.post(`/bots/martingale/${botId}/start/`),
  martingaleStop: (botId: string) => api.post(`/bots/martingale/${botId}/stop/`),
  /** Bot-order history — filter params passed defensively (model FK names). */
  // Wire keys are mixed-case (Time/Side/Pair/Order_type/Status) — normalize.
  orders: (params: Record<string, string | number | undefined> = {}) =>
    api.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(`/bots/orders/${qs(params)}`).then(normalizeOrderPage),
  pairConfigs: (page = 1) => api.get<PaginatedResponse<BotPairConfig> | BotPairConfig[]>(`/bots/pair-configs/${qs({ page })}`),
};

// ---------- Trading app (§6.2 — main unified API) ----------
export const tradingApi = {
  exchangesList: () => api.get<ExchangeListResponse>("/trading/exchanges/list/"),
  exchangeSymbols: (name: string) => api.get<ExchangeSymbolsResponse>(`/trading/exchanges/${name}/symbols/`),
  credentials: () => api.get<PaginatedResponse<ExchangeCredentials> | ExchangeCredentials[]>("/trading/credentials/"),
  createCredentials: (body: CreateCredentialsRequest) => api.post<ExchangeCredentials>("/trading/credentials/", body),
  deleteCredentials: (id: string) => api.delete(`/trading/credentials/${id}/`),
  pairs: (page = 1) => api.get<PaginatedResponse<TradingPair> | TradingPair[]>(`/trading/pairs/${qs({ page })}`),
  status: () => api.get<TradingStatus>("/trading/status/"),
  rates: () => api.get<Record<string, unknown>>("/trading/rates/"),
  /** Read-only admin-authored parameter presets (trading/views.py:129). */
  strategyConfigs: () =>
    api.get<PaginatedResponse<StrategyConfig> | StrategyConfig[]>("/trading/strategy-configs/"),
};

// ---------- Exchanges app (§6.1 — legacy, connect flow) ----------
export const exchangesApi = {
  list: () => api.get<PaginatedResponse<Exchange> | Exchange[]>("/exchanges/list/"),
  credentials: () => api.get<PaginatedResponse<ExchangeCredentials> | ExchangeCredentials[]>("/exchanges/credentials/"),
  createCredentials: (body: CreateCredentialsRequest) => api.post<ExchangeCredentials>("/exchanges/credentials/", body),
  deleteCredentials: (id: string) => api.delete(`/exchanges/credentials/${id}/`),
  supportedPairs: () => api.get<LooseObject>("/exchanges/supported-pairs/"),
  status: () => api.get<LooseObject>("/exchanges/status/"),
  symbols: (name: string) => api.get<ExchangeSymbolsResponse>(`/exchanges/${name}/symbols/`),
  rates: () => api.get<Record<string, unknown>>("/exchanges/rates/"),
  blockchainAddresses: () => api.get<PaginatedResponse<BlockchainAddress> | BlockchainAddress[]>("/exchanges/blockchain-addresses/"),
};

// ---------- Subscriptions & signaling (§4) ----------
export const subscriptionsApi = {
  publicPlans: () => api.get<PlanListResponse>("/subscriptions/public/plans/"),
  telegramPlans: () => api.get<PlanListResponse>("/subscriptions/telegram/plans/"),
  botPlans: () => api.get<PlanListResponse>("/subscriptions/bot-plans/"),
  mySubscription: () => api.get<MySubscriptionResponse>("/subscriptions/my-subscription/"),
  botSubscribe: (plan_id: string) => api.post("/subscriptions/bot-subscribe/", { plan_id }),
  telegramSubscribe: (body: TelegramSubscribeRequest, screenshot?: File | null) => {
    if (screenshot) {
      const form = new FormData();
      Object.entries(body).forEach(([k, v]) => v !== undefined && v !== null && form.append(k, String(v)));
      form.append("payment_screenshot", screenshot);
      return api.post("/subscriptions/telegram/subscribe/", form);
    }
    return api.post("/subscriptions/telegram/subscribe/", body);
  },
  telegramMyUsage: () => api.get<BotUsage>("/subscriptions/telegram/my-usage/"),
  botMyUsage: () => api.get<BotUsage>("/subscriptions/bot-my-usage/"),
  signals: (page = 1) => api.get<PaginatedResponse<SignalRow> | SignalRow[]>(`/subscriptions/signals/${qs({ page })}`),
  signalResults: (page = 1) => api.get<PaginatedResponse<SignalResultRow> | SignalResultRow[]>(`/subscriptions/signal-results/${qs({ page })}`),
  channels: () => api.get<PaginatedResponse<ChannelRow> | ChannelRow[]>("/subscriptions/channels/"),
  // Admin channels (§4)
  adminChannels: () =>
    api.get<PaginatedResponse<AdminChannel> | AdminChannel[]>("/subscriptions/admin/channels/"),
  createAdminChannel: (body: Record<string, unknown>) =>
    api.post<AdminChannel>("/subscriptions/admin/channels/create/", body),
};

/** my-subscription/ is always 200 — parse the two shapes defensively (§4). */
export function parseMySubscription(data: MySubscriptionResponse | undefined | null): BotSubscription | null {
  if (!data) return null;
  if ("subscription" in data) return (data as { subscription: BotSubscription | null }).subscription ?? null;
  return data as BotSubscription;
}

// ---------- Investments & positions (§7) ----------
export const investmentsApi = {
  // Capitalized wire keys (Side/Price/Time/Status) — normalize to the model.
  orders: (params: Record<string, string | number | undefined> = {}) =>
    api.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>(`/investments/orders/${qs(params)}`).then(normalizeOrderPage),
  positions: (page = 1) => api.get<PaginatedResponse<Position> | Position[]>(`/investments/positions/${qs({ page })}`),
  balances: () => api.get<PaginatedResponse<UserBalance> | UserBalance[]>("/investments/balances/"),
  myOrders: () =>
    api.get<PaginatedResponse<Record<string, unknown>> | Record<string, unknown>[]>("/investments/users/my-orders/").then(normalizeOrderPage),
  profile: () => api.get<LooseObject>("/investments/users/profile/"),
  /** Indicator snapshots pushed by webhooks; filterable by type/pair/exchange. */
  technicalIndicators: (params: Record<string, string | number | undefined> = {}) =>
    api.get<PaginatedResponse<TechnicalIndicatorRow> | TechnicalIndicatorRow[]>(
      `/investments/technical-indicators/${qs(params)}`,
    ),
  quantumAiDeposit: (botId: string, body: Record<string, unknown>) =>
    api.post<LooseObject>(`/investments/bots/quantum-ai/${botId}/deposit/`, body),
  // Quantum AI locks (§7)
  quantumLocks: () => api.get<PaginatedResponse<QuantumLock> | QuantumLock[]>("/investments/bots/quantum-ai/locks/"),
  createQuantumLock: (body: Record<string, unknown>) =>
    api.post<QuantumLock>("/investments/bots/quantum-ai/locks/", body),
  withdrawQuantumLock: (lockId: string, body: Record<string, unknown>) =>
    api.post<QuantumLock>(`/investments/bots/quantum-ai/locks/${lockId}/withdraw/`, body),
  creditQuantumLock: (lockId: string, body: Record<string, unknown>) =>
    api.post<QuantumLock>(`/investments/bots/quantum-ai/locks/${lockId}/credit/`, body),
  // Quantum AI withdrawal requests (§7)
  listQuantumWithdrawalRequests: () =>
    api.get<PaginatedResponse<QuantumWithdrawalRequest> | QuantumWithdrawalRequest[]>("/investments/bots/quantum-ai/withdrawal-requests/"),
  decideQuantumWithdrawal: (requestId: string, body: Record<string, unknown>) =>
    api.post<QuantumWithdrawalRequest>(`/investments/bots/quantum-ai/withdrawal-requests/${requestId}/decide/`, body),
};

// ---------- Payments (§8) ----------
export const paymentsApi = {
  subscriptionPlans: () => api.get<PaginatedResponse<SubscriptionPlan> | SubscriptionPlan[]>("/payments/subscription-plans/"),
  quantumDeposits: () => api.get<PaginatedResponse<InvestorDeposit> | InvestorDeposit[]>("/payments/quantum-deposits/"),
  withdrawals: (page = 1) => api.get<PaginatedResponse<WithdrawalRequest> | WithdrawalRequest[]>(`/payments/withdrawals/${qs({ page })}`),
  createWithdrawal: (body: Record<string, unknown>) => api.post<WithdrawalRequest>("/payments/withdrawals/", body),
  transactions: (page = 1) => api.get<PaginatedResponse<PaymentTransaction> | PaymentTransaction[]>(`/payments/transactions/${qs({ page })}`),
  blockchainAddresses: () => api.get<PaginatedResponse<BlockchainAddress> | BlockchainAddress[]>("/payments/blockchain-addresses/"),
  paymentCoins: () => api.get<{ coins?: PaymentCoin[] } | PaymentCoin[]>("/payments/payment-coins/"),
  paymentCodes: () => api.get<PaginatedResponse<PaymentCode> | PaymentCode[]>("/payments/payment-codes/"),
  createPaymentCode: (body: CreatePaymentCodeRequest) => api.post<PaymentCode>("/payments/payment-codes/", body),
  paymentCode: (code: string, coinId?: string) =>
    api.get<PaymentCode>(`/payments/payment-codes/${code}/${qs({ coin_id: coinId })}`),
  requotePaymentCode: (code: string, coinId?: string) =>
    api.post<PaymentCode>(`/payments/payment-codes/${code}/quote/`, coinId ? { coin_id: coinId } : {}),
  submitProof: (code: string, body: Record<string, unknown>, screenshot?: File | null) => {
    if (screenshot) {
      const form = new FormData();
      Object.entries(body).forEach(([k, v]) => v !== undefined && v !== null && form.append(k, String(v)));
      form.append("payment_screenshot", screenshot);
      return api.post(`/payments/payment-codes/${code}/proof/`, form);
    }
    return api.post(`/payments/payment-codes/${code}/proof/`, body);
  },
  myBotSubscription: () => api.get<BotSubscription>("/payments/subscriptions/bot/"),
  createBotSubscription: (body: Record<string, unknown>) => api.post<BotSubscription>("/payments/subscriptions/bot/create/", body),
};

/** payment-coins/ returns either a bare array or {"coins": [...]} — normalize. */
export function asCoins(data: { coins?: PaymentCoin[] } | PaymentCoin[] | undefined | null): PaymentCoin[] {
  if (!data) return [];
  return Array.isArray(data) ? data : (data.coins ?? []);
}

// ---------- Analytics (§10) ----------
export const analyticsApi = {
  // `days` is shared by all four endpoints; the backend rejects non-integers
  // with 400 invalid_days and clamps the value to 1..365.
  financial: (days?: number) => api.get<AnalyticsFinancial>(`/analytics/financial/${qs({ days })}`),
  users: (days?: number) => api.get<AnalyticsUsers>(`/analytics/users/${qs({ days })}`),
  trading: (days?: number) => api.get<AnalyticsTrading>(`/analytics/trading/${qs({ days })}`),
  exchanges: (days?: number) => api.get<AnalyticsExchanges>(`/analytics/exchanges/${qs({ days })}`),
};

// ---------- Referrals (§9) ----------
export const referralsApi = {
  myStats: () => api.get<ReferralStats>("/referrals/my-stats/"),
  // Backend serializer field is `referral_code` (views.py:24), not `code`.
  apply: (code: string) => api.post<{ message: string; referrer: string }>("/referrals/apply/", { referral_code: code }),
  payoutRequests: () => api.get<{ payout_requests: PayoutRequestRow[] } | PayoutRequestRow[]>("/referrals/payout-requests/"),
  requestPayout: (amount: string) => api.post<PayoutRequestRow>("/referrals/payout-requests/", { amount }),
};

/** payout-requests/ returns either a bare array or {"payout_requests": [...]} — normalize. */
export function asPayoutRequests(data: { payout_requests: PayoutRequestRow[] } | PayoutRequestRow[] | undefined | null): PayoutRequestRow[] {
  if (!data) return [];
  return Array.isArray(data) ? data : (data.payout_requests ?? []);
}

export type { BillingCycle, BotSubscription, SubscriptionPlan };
