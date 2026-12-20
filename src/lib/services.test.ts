import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  errorMessage: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

import { api } from "@/lib/api";
import {
  adminApi,
  analyticsApi,
  asCoins,
  asList,
  asPayoutRequests,
  authApi,
  botsApi,
  exchangesApi,
  investmentsApi,
  parseMySubscription,
  paymentsApi,
  referralsApi,
  subscriptionsApi,
  tradingApi,
  usersApi,
} from "@/lib/services";
import { clearAuthToken, getAuthToken, getRefreshToken, setTokens } from "@/lib/authToken";

const mockedApi = vi.mocked(api);

beforeEach(() => {
  vi.clearAllMocks();
  clearAuthToken();
});

describe("asList", () => {
  it("returns arrays untouched", () => {
    expect(asList([1, 2])).toEqual([1, 2]);
  });
  it("unwraps {results} pagination", () => {
    expect(asList({ results: ["a"], count: 1 } as unknown as never)).toEqual(["a"]);
  });
  it("unwraps the plans envelope", () => {
    expect(asList({ plans: ["p1", "p2"] } as unknown as never)).toEqual(["p1", "p2"]);
  });
  it("returns [] for null, undefined or unknown shapes", () => {
    expect(asList(null)).toEqual([]);
    expect(asList(undefined)).toEqual([]);
    expect(asList({} as unknown as never)).toEqual([]);
  });
  it("prefers results when both keys are present", () => {
    expect(asList({ results: ["r"], plans: ["p"] } as unknown as never)).toEqual(["r"]);
  });
});

describe("authApi", () => {
  it("login persists both tokens", async () => {
    mockedApi.post.mockResolvedValue({ tokens: { access_token: "acc", refresh_token: "ref" } } as unknown as never);
    await authApi.login({ email: "a@b.c", password: "pw" } as unknown as never);
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/login/", { email: "a@b.c", password: "pw" });
    expect(getAuthToken()).toBe("acc");
    expect(getRefreshToken()).toBe("ref");
  });
  it("register persists tokens when the response includes them", async () => {
    mockedApi.post.mockResolvedValue({ tokens: { access_token: "acc", refresh_token: "ref" } } as unknown as never);
    await authApi.register({ email: "n@b.c" } as unknown as never);
    expect(getAuthToken()).toBe("acc");
  });
  it("register tolerates a token-less response", async () => {
    mockedApi.post.mockResolvedValue({ message: "verify email" } as unknown as never);
    await authApi.register({ email: "n@b.c" } as unknown as never);
    expect(getAuthToken()).toBeNull();
  });
  it("logout sends the refresh token and clears local state", async () => {
    setTokens("acc", "ref");
    mockedApi.post.mockResolvedValue(undefined);
    await authApi.logout();
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/logout/", { refresh_token: "ref" });
    expect(getAuthToken()).toBeNull();
  });
  it("logout clears local state even when the server call fails", async () => {
    setTokens("acc", "ref");
    mockedApi.post.mockRejectedValue(new Error("offline"));
    await authApi.logout();
    expect(getAuthToken()).toBeNull();
  });
  it("logout without refresh token sends empty body", async () => {
    mockedApi.post.mockResolvedValue(undefined);
    await authApi.logout();
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/logout/", {});
  });
  it("me/update/verify/email/phone/2fa/password endpoints", async () => {
    mockedApi.get.mockResolvedValue({ id: "u" } as unknown as never);
    mockedApi.post.mockResolvedValue({ ok: true } as unknown as never);
    mockedApi.patch.mockResolvedValue({ id: "u" } as unknown as never);
    await authApi.me();
    await authApi.updateMe({ first_name: "A" } as unknown as never);
    await authApi.verifyEmail();
    await authApi.verifyEmailConfirm("tok");
    mockedApi.post.mockResolvedValueOnce({ user: {}, tokens: { access_token: "ga", refresh_token: "gr" }, message: "ok" } as unknown as never);
    await authApi.googleAuth("g2");
    expect(getAuthToken()).toBe("ga");
    await authApi.verifyPhone("+1");
    await authApi.verifyPhoneConfirm("123", "+1");
    await authApi.twoFactorSetup("pw");
    await authApi.twoFactorConfirm("000000");
    await authApi.twoFactorDisable("pw", "000000");
    await authApi.changePassword("o", "n", "n");
    await authApi.passwordReset("a@b.c");
    await authApi.passwordResetConfirm("t", "n", "n");
    expect(mockedApi.get).toHaveBeenCalled();
    expect(mockedApi.patch).toHaveBeenCalledWith("/auth/user/", { first_name: "A" });
  });
});

describe("users/admin/bots/trading/exchanges", () => {
  it("calls users and admin endpoints", async () => {
    mockedApi.get.mockResolvedValue([]);
    mockedApi.post.mockResolvedValue({});
    await usersApi.deactivate("pw");
    await usersApi.exportData();
    await adminApi.stats();
    await adminApi.users(2);
    await adminApi.restrictUser("1");
    await adminApi.restrictUser("1", { reason: "x" });
    await adminApi.botsOverview();
    await adminApi.tradeLogs(3);
    await adminApi.sendEmail({ subject: "s" } as unknown as never);
    await adminApi.deposits();
    await adminApi.approveDeposit("d1");
    await adminApi.rejectDeposit("d2");
    await adminApi.rejectDeposit("d3", "bad");
    await adminApi.processWithdrawal({ id: 1 });
    await adminApi.createBlockchainAddress({ coin_type: "USDT", blockchain: "TRC20", address: "a" });
    await adminApi.payoutRequests();
    await adminApi.payoutRequests("all");
    await adminApi.approvePayoutRequest("p1", { payout_amount: 1, notes: "n" });
    await adminApi.rejectPayoutRequest("p2");
    await adminApi.rejectPayoutRequest("p3", { notes: "n" });
    await adminApi.adminChannels();
    await adminApi.createAdminChannel({ name: "c" });
  });

  it("calls bots endpoints", async () => {
    mockedApi.get.mockResolvedValue([]);
    mockedApi.post.mockResolvedValue({});
    mockedApi.delete.mockResolvedValue(undefined);
    await botsApi.signalBots();
    await botsApi.gridBots(2);
    await botsApi.martingaleBots(2);
    await botsApi.signalBot("1");
    await botsApi.gridBot("1");
    await botsApi.martingaleBot("1");
    await botsApi.createSignalBot({ a: 1 });
    await botsApi.createGridBot({ a: 1 });
    await botsApi.createMartingaleBot({ a: 1 });
    await botsApi.deleteSignalBot("1");
    await botsApi.toggleSignalBotActive("1");
    await botsApi.deleteGridBot("1");
    await botsApi.deleteMartingaleBot("1");
    await botsApi.gridStart("1");
    await botsApi.gridStop("1");
    await botsApi.martingaleStart("1");
    await botsApi.martingaleStop("1");
    await botsApi.orders();
    await botsApi.orders({ bot: "1" });
    await botsApi.pairConfigs(2);
  });

  it("calls trading and exchanges endpoints", async () => {
    mockedApi.get.mockResolvedValue({});
    mockedApi.post.mockResolvedValue({});
    mockedApi.delete.mockResolvedValue(undefined);
    await tradingApi.exchangesList();
    await tradingApi.exchangeSymbols("binance");
    await tradingApi.credentials();
    await tradingApi.createCredentials({} as unknown as never);
    await tradingApi.deleteCredentials("1");
    await tradingApi.pairs(2);
    await tradingApi.status();
    await tradingApi.rates();
    await tradingApi.strategyConfigs();
    await exchangesApi.list();
    await exchangesApi.credentials();
    await exchangesApi.createCredentials({} as unknown as never);
    await exchangesApi.deleteCredentials("1");
    await exchangesApi.supportedPairs();
    await exchangesApi.status();
    await exchangesApi.symbols("binance");
    await exchangesApi.rates();
    await exchangesApi.blockchainAddresses();
  });
});

describe("subscriptions/investments/payments/analytics/referrals helpers", () => {
  it("subscriptions endpoints and helpers", async () => {
    mockedApi.get.mockResolvedValue({});
    mockedApi.post.mockResolvedValue({});
    await subscriptionsApi.publicPlans();
    await subscriptionsApi.telegramPlans();
    await subscriptionsApi.botPlans();
    await subscriptionsApi.mySubscription();
    await subscriptionsApi.botSubscribe("p1");
    await subscriptionsApi.telegramSubscribe({ plan_id: "p1" } as unknown as never);
    const file = new File(["x"], "x.png", { type: "image/png" });
    await subscriptionsApi.telegramSubscribe({ plan_id: "p1", note: "n" } as unknown as never, file);
    await subscriptionsApi.telegramMyUsage();
    await subscriptionsApi.botMyUsage();
    await subscriptionsApi.signals();
    await subscriptionsApi.signalResults(2);
    await subscriptionsApi.channels();
    await subscriptionsApi.adminChannels();
    await subscriptionsApi.createAdminChannel({ a: 1 });

    expect(parseMySubscription(null)).toBeNull();
    expect(parseMySubscription(undefined)).toBeNull();
    expect(parseMySubscription({ subscription: { id: "s" } as unknown as never } as unknown as never)).toEqual({ id: "s" });
    expect(parseMySubscription({ subscription: null } as unknown as never)).toBeNull();
    expect(parseMySubscription({ id: "s2" } as unknown as never)).toEqual({ id: "s2" });
  });

  it("investments endpoints", async () => {
    mockedApi.get.mockResolvedValue([]);
    mockedApi.post.mockResolvedValue({});
    await investmentsApi.orders();
    await investmentsApi.orders({ page: 1 });
    await investmentsApi.positions(2);
    await investmentsApi.balances();
    await investmentsApi.myOrders();
    await investmentsApi.profile();
    await investmentsApi.technicalIndicators({ pair: "BTC" });
    await investmentsApi.quantumAiDeposit("b1", { amount: 1 });
    await investmentsApi.quantumLocks();
    await investmentsApi.createQuantumLock({ a: 1 });
    await investmentsApi.withdrawQuantumLock("l1", { a: 1 });
    await investmentsApi.creditQuantumLock("l1", { a: 1 });
    await investmentsApi.listQuantumWithdrawalRequests();
    await investmentsApi.decideQuantumWithdrawal("r1", { approve: true });
  });

  it("payments endpoints and helpers", async () => {
    mockedApi.get.mockResolvedValue([]);
    mockedApi.post.mockResolvedValue({});
    await paymentsApi.subscriptionPlans();
    await paymentsApi.quantumDeposits();
    await paymentsApi.withdrawals(2);
    await paymentsApi.createWithdrawal({ amount: 1 });
    await paymentsApi.transactions(2);
    await paymentsApi.blockchainAddresses();
    await paymentsApi.paymentCoins();
    await paymentsApi.paymentCodes();
    await paymentsApi.createPaymentCode({} as unknown as never);
    await paymentsApi.paymentCode("C1");
    await paymentsApi.paymentCode("C1", "coin");
    await paymentsApi.requotePaymentCode("C1");
    await paymentsApi.requotePaymentCode("C1", "coin");
    await paymentsApi.submitProof("C1", { tx: "1" });
    const file = new File(["x"], "x.png", { type: "image/png" });
    await paymentsApi.submitProof("C1", { tx: "1" }, file);
    await paymentsApi.myBotSubscription();
    await paymentsApi.createBotSubscription({ plan: 1 });

    expect(asCoins(null)).toEqual([]);
    expect(asCoins(undefined)).toEqual([]);
    expect(asCoins([{ id: "c" }] as unknown as never)).toEqual([{ id: "c" }]);
    expect(asCoins({ coins: [{ id: "c" }] } as unknown as never)).toEqual([{ id: "c" }]);
    expect(asCoins({} as unknown as never)).toEqual([]);
  });

  it("analytics/referrals endpoints and helpers", async () => {
    mockedApi.get.mockResolvedValue({});
    mockedApi.post.mockResolvedValue({});
    await analyticsApi.financial();
    await analyticsApi.users();
    await analyticsApi.trading();
    await analyticsApi.exchanges();
    // Without `days` the query string is omitted (server default period).
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/financial/");
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/exchanges/");
    // With `days` every endpoint forwards it as a query param.
    await analyticsApi.financial(7);
    await analyticsApi.users(7);
    await analyticsApi.trading(90);
    await analyticsApi.exchanges(365);
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/financial/?days=7");
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/users/?days=7");
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/trading/?days=90");
    expect(mockedApi.get).toHaveBeenCalledWith("/analytics/exchanges/?days=365");
    await referralsApi.myStats();
    await referralsApi.apply("CODE");
    await referralsApi.payoutRequests();
    await referralsApi.requestPayout("10");

    expect(asPayoutRequests(null)).toEqual([]);
    expect(asPayoutRequests(undefined)).toEqual([]);
    expect(asPayoutRequests([{ id: "p" }] as unknown as never)).toEqual([{ id: "p" }]);
    expect(asPayoutRequests({ payout_requests: [{ id: "p" }] } as unknown as never)).toEqual([{ id: "p" }]);
  });
});

describe("paymentsApi.submitProof", () => {
  it("posts JSON when no screenshot is attached", async () => {
    mockedApi.post.mockResolvedValueOnce({ status: "pending" });

    await paymentsApi.submitProof("ABC123", { payment_transaction_hash: "0xdead" }, null);

    expect(mockedApi.post).toHaveBeenCalledWith("/payments/payment-codes/ABC123/proof/", {
      payment_transaction_hash: "0xdead",
    });
  });

  it("posts multipart with the screenshot and every non-empty field", async () => {
    mockedApi.post.mockResolvedValueOnce({ status: "pending" });
    const file = new File(["png"], "proof.png", { type: "image/png" });

    await paymentsApi.submitProof(
      "ABC123",
      { payment_transaction_hash: "0xdead", payment_blockchain: "BEP20", telegram_handle: "@u" },
      file,
    );

    const [url, payload] = mockedApi.post.mock.calls.at(-1) as unknown as [string, FormData];
    expect(url).toBe("/payments/payment-codes/ABC123/proof/");
    expect(payload).toBeInstanceOf(FormData);
    // Serializer requires hash OR screenshot; both travel here.
    expect(payload.get("payment_transaction_hash")).toBe("0xdead");
    expect(payload.get("payment_blockchain")).toBe("BEP20");
    expect(payload.get("telegram_handle")).toBe("@u");
    expect(payload.get("payment_screenshot")).toBeInstanceOf(File);
  });

  it("supports a screenshot-only proof (hash omitted)", async () => {
    mockedApi.post.mockResolvedValueOnce({ status: "pending" });
    const file = new File(["png"], "only.png", { type: "image/png" });

    await paymentsApi.submitProof("ABC123", {}, file);

    const [, payload] = mockedApi.post.mock.calls.at(-1) as unknown as [string, FormData];
    expect(payload.get("payment_transaction_hash")).toBeNull();
    expect(payload.get("payment_screenshot")).toBeInstanceOf(File);
  });
});
