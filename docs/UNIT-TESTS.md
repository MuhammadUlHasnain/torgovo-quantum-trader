# Unit Tests (Vitest)

Scope: non-UI logic only — `src/lib/` (api client, auth token storage, services, utils)
and `src/hooks/` (use-mobile, use-toast). React pages/components are covered by e2e later.

## Run

```bash
npm test            # vitest run
npm run test:watch
npm run test:coverage
```

## Config

- `vitest.config.ts` is standalone (does not load `vite.config.ts`), so the dev proxy
  and ports 5175/8600 are never touched. Mirrors the `@/*` → `src/*` alias.
- `src/test/setup.ts` installs RTL cleanup and a `MemoryStorage` shim for
  `localStorage`/`sessionStorage`: jsdom 25 on Node 26 exposes neither, and Node's own
  experimental `localStorage` global is `undefined` without `--localstorage-file`.
- Only `fetch`, `matchMedia` and storage are stubbed; no network, no timers beyond fake
  timers inside the toast tests.

## Notes / gotchas

- `api` refresh tests use `vi.resetModules()` and re-import the module per test so the
  single-flight refresh promise cannot leak between cases.
- On refresh failure `forceLogin()` would navigate; jsdom cannot, so the test parks the
  path at `/auth/login` first and only asserts the session wipe.
- `catch` narrows to `unknown`; `captureError` exposes a typed view while preserving the
  runtime value for `instanceof ApiError`.
- Toast limit is 1, so ADD_TOAST always replaces the previous toast.

## Result (2026-11-13)

- `npm test`: 6 files, 53/53 passed.
- `tsc --noEmit -p tsconfig.app.json`: 0 errors.
- Coverage: lib 80.8% statements / 90.2% branches; hooks 31% (useBotSocket and
  AuraAnimations intentionally untested — WebSocket + canvas animation, out of unit scope).
