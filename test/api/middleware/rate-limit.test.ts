/**
 * Tests for KV-backed Rate Limit Middleware
 */

import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import { rateLimit } from "@/api/middleware/rate-limit";

function createMockKV() {
  const store = new Map<string, { value: string; expirationTtl?: number }>();
  return {
    store,
    kv: {
      get: async (key: string) => store.get(key)?.value ?? null,
      put: async (key: string, value: string, opts?: { expirationTtl?: number }) => {
        store.set(key, { value, expirationTtl: opts?.expirationTtl });
      },
    },
  };
}

describe("KV-backed rateLimit middleware", () => {
  test("tracks requests in AUTH_KV and enforces 429 limit", async () => {
    const { store, kv } = createMockKV();
    const app = new Hono<{ Bindings: { AUTH_KV: typeof kv } }>();

    app.use("*", rateLimit({ maxRequests: 2, windowSeconds: 30 }));
    app.get("/api/test", (c) => c.json({ ok: true }));

    const env = { AUTH_KV: kv };
    const headers = { "cf-connecting-ip": "1.2.3.4" };

    const r1 = await app.request("/api/test", { headers }, env);
    expect(r1.status).toBe(200);
    expect(r1.headers.get("X-RateLimit-Limit")).toBe("2");
    expect(r1.headers.get("X-RateLimit-Remaining")).toBe("1");

    const r2 = await app.request("/api/test", { headers }, env);
    expect(r2.status).toBe(200);
    expect(r2.headers.get("X-RateLimit-Remaining")).toBe("0");

    const r3 = await app.request("/api/test", { headers }, env);
    expect(r3.status).toBe(429);
    expect(r3.headers.get("Retry-After")).toBeDefined();
    const body = (await r3.json()) as { success: boolean; code: string };
    expect(body.success).toBe(false);
    expect(body.code).toBe("RATE_LIMIT_EXCEEDED");

    // Enforces minimum 60s KV expirationTtl even when windowSeconds < 60
    const entry = Array.from(store.values())[0];
    expect(entry?.expirationTtl).toBe(60);
  });

  test("skips configured paths", async () => {
    const { kv } = createMockKV();
    const app = new Hono<{ Bindings: { AUTH_KV: typeof kv } }>();

    app.use("*", rateLimit({ maxRequests: 1, skipPaths: ["/api/health"] }));
    app.get("/api/health", (c) => c.json({ ok: true }));

    const env = { AUTH_KV: kv };
    expect((await app.request("/api/health", {}, env)).status).toBe(200);
    expect((await app.request("/api/health", {}, env)).status).toBe(200);
  });

  test("fails open if KV throws", async () => {
    const app = new Hono<{ Bindings: { AUTH_KV: { get: () => Promise<string | null> } } }>();
    app.use("*", rateLimit({ maxRequests: 1 }));
    app.get("/api/test", (c) => c.json({ ok: true }));

    const res = await app.request(
      "/api/test",
      {},
      {
        AUTH_KV: {
          get: async () => {
            throw new Error("KV unavailable");
          },
        },
      }
    );

    expect(res.status).toBe(200);
  });
});
