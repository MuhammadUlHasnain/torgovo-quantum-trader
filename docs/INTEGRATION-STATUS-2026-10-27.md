# Integration status — torgovo-quantum-trader ↔ torgovo2 backend

Date: 2026-10-27. Session: wire the real frontend repo (github.com/MuhammadUlHasnain/torgovo-quantum-trader)
to the torgovo2 backend at /mnt/data/Projects/torgovo2.

## Stack state (pinned ports, MEMORY 2026-10-18)

| Service | Port | How started | Log |
|---|---|---|---|
| PostgreSQL | 5444 | `pg_ctl -D /home/arcore/pgdata -l /home/arcore/pgdata/server.log start` | ~/pgdata/server.log |
| Django (runserver) | 8600 | `venv/bin/python manage.py runserver 127.0.0.1:8600` (bg) | torgovo2/logs/daphne-8600.log |
| Vite dev | 5175 | `npm run dev` (bg, strictPort) | torgovo-quantum-trader/vite-5175.log |

PG postmaster.pid was stale (reboot killed cluster) → cleared by pg_ctl start.
Vite proxies `/api` → `http://127.0.0.1:8600` (same-origin, no CORS needed in dev).

## Smoke test results (all via http://127.0.0.1:5175/api proxy)

| Step | Endpoint | Result |
|---|---|---|
| Register | POST /auth/register/ | 200 — user id 1, access+refresh tokens |
| Login | POST /auth/login/ | 200 — tokens |
| Me | GET /auth/user/ (Bearer) | 200 — profile |
| Refresh | POST /auth/refresh-token/ | 200 |
| Root page | GET / | 200 |

Test user (dev DB, wipeable): smoke@test.dev / Str0ngPass!23.

## Changes made (this repo)

1. `vite.config.ts` — port 8080 → **5175** + `strictPort: true` + `/api` proxy to 8600.
   8080 is claimed by firefly/torgovo_new (MEMORY pinned ports).
2. `src/pages/dashboard/CreateSignalBot.tsx` — webhook URL was hardcoded `http://localhost:8000/...`
   (wrong port); now derived from `API_BASE_URL` (import added).
3. `src/pages/dashboard/BotDetail.tsx` — fixed 4 pre-existing tsc errors (TS2322: any[] → [string,string]
   tuple in config spread; missing paren after `as` cast). `tsc --noEmit` now exit 0.

## Known open issues (not yet fixed)

- **Mocked pages**: `CreateSignalBot.tsx`, `InvestInBot.tsx`, `Withdrawals.tsx` still use
  `setTimeout` + `Math.random()` fake flows (grep: "Simulate API call"). Contract wrappers in
  `src/lib/services.ts` already exist — pages need wiring to real endpoints.
- `Home.tsx` also matched the mock grep (likely marketing hero only — verify before touching).
- Backend login rate-limiter is in-memory (per-process) — restart resets counters (CAH lesson).
- Celery worker/beat not started — needed only for flows that dispatch async bot tasks.

## How to re-run smoke test

```bash
B=http://127.0.0.1:5175/api
curl -s $B/auth/login/ -H 'Content-Type: application/json' \
  -d '{"email":"smoke@test.dev","password":"Str0ngPass!23"}' | head -c 200
```

## 2026-10-27 — AdminPages typing + empty-table fix

1. `src/pages/dashboard/admin/AdminPages.tsx` — removed all `any` (10 → 0):
   `fmt(v: unknown)`, `GenericTable rows: Record<string, unknown>[]`, `ListPage fn: () => Promise<unknown>`,
   `asList<AdminChannel>` instead of `asList<any>`, `BadgeProps["variant"]` for badge variants.
2. Empty-table bug fixed: `ListPage` read `data.bots` / `data.logs` / `data.data` only, but
   `/users/admin/bots/overview/` returns a flat summary keyed by bot type, so "All Bots" rendered
   "Nothing to show yet." New `rowsOf()` normalises arrays, `{results}`, `{bots|logs|data}` and
   `{by_type}` (→ one row per bot type). `/users/admin/trade-logs/` still paginates via `{results}`.
3. Verified: `tsc --noEmit` exit 0, `eslint src/pages/dashboard/admin/AdminPages.tsx` 0 errors,
   `vitest run` 74/74. Repo-wide `no-explicit-any` 69 → 59 (remaining are outside admin scope).

## 2026-10-27 — Analytics page wired to real contract

1. `src/lib/services.ts` — `analyticsApi.{financial,users,trading,exchanges}` now take an
   optional `days` and forward it via `qs({ days })`; without it the query string is omitted
   (server default = 30). Backend rejects non-integers with 400 `invalid_days` and clamps 1..365.
2. `src/types/api.ts` — `AnalyticsTrading` gains `closed_orders`, `winning_orders`, `win_rate`,
   `realized_pnl_total`; `AnalyticsExchanges` now typed (`exchange_volume`, `exchange_pairs`,
   `active_bots_per_exchange`) instead of `{[key: string]: unknown}`.
3. `src/pages/dashboard/Analytics.tsx` — correctness pass on tiles/charts:
   - period is actually sent (`days = Number(period)`); "Custom range" removed (unsupported);
   - "Total Profit" → "Realized P&L" (`realized_pnl_total`), subtitle shows net revenue + closed count;
   - win-rate tile uses `win_rate` over closed trades (was BUY-orders / all-orders, printed as `X.%`);
   - "Trading Performance" → "Cash Flow" with two real series (deposits, withdrawals — the old chart
     plotted deposits as "profit" and withdrawals as "trades");
   - "Active Users" → "Total Users" (it always rendered `total_users`);
   - pair bars now volume + share of orders instead of a fake per-pair win rate;
   - new **Exchanges** tab: active bots per exchange bar chart + exchange volume table;
   - any failed analytics call surfaces an error banner instead of silent zeros.
4. Verified: `tsc --noEmit` exit 0, `vitest run` 74/74 (services test asserts `?days=` on all four
   endpoints), `vite build` OK. Backend: `tests/analytics` 75 passed, flake8 clean.

## 2026-10-27 — Payments proof submission wired + full endpoint audit

1. `src/pages/dashboard/Payments.tsx` — proof submission now matches
   `PaymentCodeProofSerializer` (`apps/payments/serializers.py`): it sends an **empty body**
   before, so every submit failed the serializer's `validate()` with
   `Either payment_screenshot or payment_transaction_hash is required`. Now an inline proof
   form collects `payment_transaction_hash`, `payment_blockchain`, `telegram_handle` and an
   optional `payment_screenshot`, the client mirrors the backend rule (hash OR screenshot),
   only non-empty fields are sent, and the request goes out as `FormData` when a screenshot
   is attached (`paymentsApi.submitProof(code, body, screenshot)`).
2. Response handling: `POST /payments/payment-codes/<code>/proof/` returns **201** with the
   serialized `PaymentCode` plus `subscription_id` — the mutation invalidates the payment-codes
   and bot-subscriptions queries so the approval state refreshes without a manual reload.
3. **Endpoint audit (all dashboard pages, `src/lib/services.ts` vs backend URLconfs)** —
   every path resolves; no other mismatch found:
   - auth/users (`login`, `refresh`, `me`, `password`, `admin/bots/overview`, `admin/trade-logs`,
     `admin/users/<pk>/restrict`, `admin/emails/send`, `admin/withdrawals/process`) — `apps/users/urls.py`
   - bots (`signal-bots|grid-bots|martingale-bots`, `*/toggle_active`, `grid|martingale/<id>/start|stop`)
     — `apps/bots/urls.py` (custom start/stop are explicit paths, not `@action`; there is no
     `investor-portfolios` route in either repo — corrected 2026-10-27)
   - trading (`exchanges/list`, `exchanges/<name>/symbols`, `credentials`, `pairs`, `status`,
     `strategy-configs`, `rates`) — `apps/trading/urls.py`
   - payments (`subscription-plans`, `transactions`, `withdrawals`, `quantum-deposits`,
     `payment-coins`, `payment-codes[/<code>[/proof|/quote]]`, `blockchain-addresses`,
     `subscriptions/bot[/create|/<id>/approve|reject]`, `admin/deposits/<id>/approve|reject`,
     `admin/payout-requests[...]`, `quantum-ai/<bot_id>/deposit`) — `apps/payments/urls.py`
   - subscriptions/referrals/investments/notifications — unchanged, previously verified.
4. Verified: `tsc --noEmit` exit 0, `vitest run` **83/83** (9 files), repo lint clean on the
   touched file. Backend untouched.

## 2026-10-27 — Live smoke vs real backend + Analytics staff gate

1. **Live smoke (real backend :8600, real PG :5444, smoke@test.dev)** — 22 endpoints hit with a real
   JWT; **21 × 200**, one expected 403:
   - 200: `auth/user/`, `bots/{signal,grid,martingale}-bots/`, `payments/{payment-coins,payment-codes,
     subscription-plans,transactions,withdrawals,blockchain-addresses,subscriptions/bot}/`,
     `trading/{exchanges/list,credentials,strategy-configs,pairs}/`, `subscriptions/{bot-my-usage,
     my-subscription}/`, `referrals/{my-stats,payout-requests}/`, `users/export-data/`.
   - 403: `analytics/financial/` → `PERMISSION_DENIED` for a non-staff user. **Correct by contract**
     (`apps/analytics/views.py` = `@permission_classes([IsAdminUser])`).
2. **Bug found + fixed**: `/dashboard/analytics` was reachable by non-staff (plain route + sidebar
   link), so every visit produced three 403s and an error page. Fix:
   - `src/App.tsx` — route wrapped in the existing `<AdminRoute />` layout guard (renders `<Outlet/>`,
     so nested `index` route) exactly like `/dashboard/admin/*`;
   - `src/components/dashboard/DashboardSidebarNav.tsx` — Analytics link rendered only when
     `isStaff` (already destructured from `useAuth()`).
3. Login response shape re-verified: `{user, tokens:{access_token, refresh_token}, message}` —
   `services.ts:41` reads `r.tokens.access_token` (correct); `api.ts:71` refresh path likewise.
4. Verified: `tsc --noEmit` 0, `vitest run` **83/83**, eslint clean on the 3 touched files.
   Backend untouched.

## 2026-10-27 (b) — Staff-only surface sweep + build

1. Swept every staff-only call site (`/users/admin/*`, `/subscriptions/admin/*`, `/analytics/*`,
   payments admin approve/reject) and mapped each to its route:
   - `adminApi.*` → only `src/pages/dashboard/admin/AdminPages.tsx`, rendered under
     `/dashboard/admin/*` = `<AdminRoute />`. Gated ✓.
   - `referralsApi.payoutRequests` in `Referrals.tsx` → verified **200 for non-staff** (owner-scoped
     endpoint), so no gate needed ✓.
   - `/analytics/*` → the only ungated one; fixed in entry (a). No other gaps.
2. `src/pages/dashboard/AdminChannels.tsx` is **dead code** — unrouted; the live page is the
   `AdminChannels` export in `AdminPages.tsx`. Left in place (out of scope), flagged for deletion.
3. Verified: `tsc --noEmit` 0, `vitest run` 83/83, eslint clean, `vite build` ✓ (18.6s; pre-existing
   >500 kB chunk warning only). Backend untouched.

## 2026-10-27 (c) — Proof payload pinned by tests

`paymentsApi.submitProof` was untested; added 3 cases to `src/lib/services.test.ts`:
JSON body when no file, multipart with every non-empty field + the `File` under
`payment_screenshot`, and screenshot-only proof (hash absent → `null`, still valid per serializer).
Gates: **vitest 86/86** (was 83), `tsc --noEmit` 0.
