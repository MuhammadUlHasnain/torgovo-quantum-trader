import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type ApiModule = typeof import("@/lib/api");
type AuthModule = typeof import("@/lib/authToken");

let apiMod: ApiModule;
let auth: AuthModule;
let fetchMock: ReturnType<typeof vi.fn>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Fresh module graph per test: api.ts keeps single-flight refresh state and
// authToken.ts keeps an in-memory cache.
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  auth = await import("@/lib/authToken");
  apiMod = await import("@/lib/api");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type CapturedError = { status?: number; message?: string; code?: string; fieldErrors?: unknown };

// `catch` narrows to `unknown`; tests assert on ApiError fields, so surface a
// typed view while keeping the runtime value intact for `instanceof`.
const captureError = (e: unknown) => e as CapturedError;

describe("parseApiError", () => {
  it("parses the string envelope {error: '...'}", () => {
    const err = apiMod.parseApiError(400, { error: "Invalid code" });
    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe("Invalid code");
  });

  it("parses the object envelope with code, field errors and details", () => {
    const err = apiMod.parseApiError(422, {
      error: {
        message: "Validation failed",
        code: "validation_error",
        field_errors: { email: ["Enter a valid email."] },
        details: { field: "email" },
      },
    });
    expect(err.message).toBe("Validation failed");
    expect(err.code).toBe("validation_error");
    expect(err.fieldErrors).toEqual({ email: ["Enter a valid email."] });
    expect(err.details).toEqual({ field: "email" });
  });

  it("falls back to a generic object-envelope message", () => {
    const err = apiMod.parseApiError(400, { error: { code: "x" } });
    expect(err.message).toBe("Request failed (400)");
    expect(err.code).toBe("x");
  });

  it("parses legacy {message} bodies", () => {
    expect(apiMod.parseApiError(403, { message: "Forbidden" }).message).toBe("Forbidden");
  });

  it("falls back for empty or unparsable bodies", () => {
    expect(apiMod.parseApiError(500, null).message).toBe("Request failed (500)");
    expect(apiMod.parseApiError(500, {}).message).toBe("Request failed (500)");
  });
});

describe("errorMessage", () => {
  it("returns the API message for ordinary errors", () => {
    expect(apiMod.errorMessage(new apiMod.ApiError(400, "Bad input"))).toBe("Bad input");
  });

  it("defaults 429 to a rate-limit hint when the message is empty", () => {
    expect(apiMod.errorMessage(new apiMod.ApiError(429, ""))).toBe(
      "Too many attempts. Please wait and try again."
    );
  });

  it("maps network TypeErrors to a connection message", () => {
    expect(apiMod.errorMessage(new TypeError("Failed to fetch"))).toBe(
      "Can't reach the server. Check your connection."
    );
  });

  it("uses Error.message for unknown errors", () => {
    expect(apiMod.errorMessage(new Error("boom"))).toBe("boom");
  });

  it("returns a generic message for non-Error values", () => {
    expect(apiMod.errorMessage("nope")).toBe("Something went wrong");
    expect(apiMod.errorMessage(undefined)).toBe("Something went wrong");
  });
});

describe("api client", () => {
  it("sends JSON with the bearer token and parses the response", async () => {
    auth.setAuthToken("tok-1");
    fetchMock.mockResolvedValue(json({ ok: true }));

    const out = await apiMod.api.get<{ ok: boolean }>("/bots/");

    expect(out).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/bots/");
    expect(init.method).toBe("GET");
    expect(init.headers["Authorization"]).toBe("Bearer tok-1");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBeUndefined();
  });

  it("serializes POST bodies as JSON", async () => {
    fetchMock.mockResolvedValue(json({ id: 1 }, 201));

    await apiMod.api.post("/bots/", { name: "g" });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.headers["Authorization"]).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ name: "g" });
  });

  it("lets FormData set its own boundary", async () => {
    const fd = new FormData();
    fd.append("file", "x");
    fetchMock.mockResolvedValue(json({ ok: true }));

    await apiMod.api.post("/upload/", fd);

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBe(fd);
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("returns undefined for 204 responses", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(apiMod.api.delete("/bots/1/")).resolves.toBeUndefined();
  });

  it("returns undefined for empty 200 bodies", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 200 }));
    await expect(apiMod.api.get("/empty/")).resolves.toBeUndefined();
  });

  it("throws a parsed ApiError on non-2xx", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { message: "Nope", code: "forbidden", field_errors: { a: ["b"] } } }, 403)
    );

    const err = (await apiMod.api.get("/x/").catch(captureError)) as CapturedError;
    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(err.status).toBe(403);
    expect(err.message).toBe("Nope");
    expect(err.code).toBe("forbidden");
    expect(err.fieldErrors).toEqual({ a: ["b"] });
  });

  it("refreshes the token once on 401 and retries the request", async () => {
    auth.setTokens("old-access", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(json({ access_token: "new-access", refresh_token: "refresh-2" }))
      .mockResolvedValueOnce(json({ ok: true }));

    const out = await apiMod.api.get<{ ok: boolean }>("/bots/");

    expect(out).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/refresh-token/");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refresh_token: "refresh-1" });
    expect(fetchMock.mock.calls[2][1].headers["Authorization"]).toBe("Bearer new-access");
    expect(auth.getAuthToken()).toBe("new-access");
    expect(auth.getRefreshToken()).toBe("refresh-2");
  });

  it("does not attempt a refresh when there is no token", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    const err = (await apiMod.api.get("/bots/").catch(captureError)) as CapturedError;

    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(err.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the session when refresh fails", async () => {
    // forceLogin() redirects when not already on the login page; jsdom cannot
    // navigate, so park the path there and only assert the session wipe.
    window.history.pushState({}, "", "/auth/login");
    auth.setTokens("old-access", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    const err = (await apiMod.api.get("/bots/").catch(captureError)) as CapturedError;

    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(err.status).toBe(401);
    expect(auth.getAuthToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("clears session and redirects when refresh fails off login page", async () => {
    window.history.pushState({}, "", "/dashboard");
    auth.setTokens("old-access", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    const originalLocation = window.location;
    delete (window as unknown as { location?: unknown }).location;
    (window as unknown as { location: unknown }).location = { ...originalLocation, href: "/dashboard", pathname: "/dashboard" };

    const err = (await apiMod.api.get("/bots/").catch(captureError)) as CapturedError;

    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(auth.getAuthToken()).toBeNull();
    expect(window.location.href).toBe("/auth/login");
    (window as unknown as { location: unknown }).location = originalLocation;
  });

  it("treats a network error during refresh as refresh failure", async () => {
    window.history.pushState({}, "", "/auth/login");
    auth.setTokens("old-access", "refresh-1");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockRejectedValueOnce(new TypeError("Network down"));

    const err = (await apiMod.api.get("/bots/").catch(captureError)) as CapturedError;

    expect(err).toBeInstanceOf(apiMod.ApiError);
    expect(err.status).toBe(401);
    expect(auth.getAuthToken()).toBeNull();
  });
});
