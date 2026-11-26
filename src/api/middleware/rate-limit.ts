/**
 * Rate Limiting Middleware
 *
 * Implements distributed rate limiting backed by Cloudflare KV (`AUTH_KV`)
 * with automatic fallback to an in-memory store when KV is unavailable
 * (e.g. unit tests or local environments without KV).
 */

import type { Context, Next } from "hono";
import {
  DEFAULT_RATE_LIMIT_MAX_REQUESTS,
  DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
} from "../config/constants";
import { logger } from "../shared/logger";

export interface RateLimitConfig {
  /** Maximum number of requests per window (default: 100) */
  maxRequests: number;
  /** Window size in seconds (default: 60; KV minimum TTL is 60s) */
  windowSeconds: number;
  /** Custom key generator function */
  keyGenerator?: (c: Context) => string;
  /** Skip rate limiting for these path prefixes */
  skipPaths?: string[];
  /** Custom handler for rate limit exceeded */
  onLimitExceeded?: (c: Context, retryAfter: number) => Response | Promise<Response>;
}

interface RequestRecord {
  count: number;
  resetTime: number;
}

// Fallback in-memory store when KV binding is absent (tests / local dev)
const memoryStore = new Map<string, RequestRecord>();
let lastCleanup = 0;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequests: DEFAULT_RATE_LIMIT_MAX_REQUESTS,
  windowSeconds: DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
};

function defaultKeyGenerator(c: Context): string {
  const ip =
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    "unknown";
  return `ratelimit:${ip}`;
}

function cleanupMemoryStore(now: number): void {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, record] of memoryStore.entries()) {
    if (record.resetTime <= now) {
      memoryStore.delete(key);
    }
  }
}

async function incrementCounter(
  c: Context<{ Bindings: Env }>,
  baseKey: string,
  windowSeconds: number
): Promise<{ count: number; resetTimeMs: number }> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const bucket = Math.floor(now / windowMs);
  const resetTimeMs = (bucket + 1) * windowMs;
  const kv = c.env?.AUTH_KV;

  if (kv) {
    const kvKey = `${baseKey}:${bucket}`;
    const raw = await kv.get(kvKey);
    const current = raw ? parseInt(raw, 10) || 0 : 0;
    const nextCount = current + 1;
    // Cloudflare KV enforces a minimum expirationTtl of 60 seconds
    await kv.put(kvKey, String(nextCount), {
      expirationTtl: Math.max(60, windowSeconds),
    });
    return { count: nextCount, resetTimeMs };
  }

  // Fallback for environments without AUTH_KV
  cleanupMemoryStore(now);
  let record = memoryStore.get(baseKey);
  if (!record || record.resetTime <= now) {
    record = { count: 1, resetTime: now + windowMs };
    memoryStore.set(baseKey, record);
  } else {
    record.count++;
  }
  return { count: record.count, resetTimeMs: record.resetTime };
}

/**
 * KV-backed rate limiting middleware factory
 */
export function rateLimit(config: Partial<RateLimitConfig> = {}) {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  const keyGen = fullConfig.keyGenerator || defaultKeyGenerator;

  return async function rateLimitMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
    if (fullConfig.skipPaths?.some((path) => c.req.path.startsWith(path))) {
      return next();
    }

    const key = keyGen(c);

    try {
      const { count, resetTimeMs } = await incrementCounter(
        c,
        key,
        fullConfig.windowSeconds
      );

      const retryAfter = Math.max(1, Math.ceil((resetTimeMs - Date.now()) / 1000));

      c.header("X-RateLimit-Limit", String(fullConfig.maxRequests));
      c.header(
        "X-RateLimit-Remaining",
        String(Math.max(0, fullConfig.maxRequests - count))
      );
      c.header("X-RateLimit-Reset", String(Math.ceil(resetTimeMs / 1000)));

      if (count > fullConfig.maxRequests) {
        c.header("Retry-After", String(retryAfter));

        if (fullConfig.onLimitExceeded) {
          return fullConfig.onLimitExceeded(c, retryAfter);
        }

        return c.json(
          {
            success: false,
            error: "Rate limit exceeded",
            code: "RATE_LIMIT_EXCEEDED",
            retryAfter,
          },
          429
        );
      }
    } catch (error) {
      // Fail open on transient KV errors so API availability is preserved
      logger.warn("Rate limit check failed, allowing request", {
        key,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return next();
  };
}

/**
 * Strict rate limit for sensitive routes
 */
export function strictRateLimit(config: Partial<RateLimitConfig> = {}) {
  return rateLimit({
    maxRequests: 5,
    windowSeconds: 60,
    ...config,
  });
}

/**
 * API rate limit for general API routes
 */
export function apiRateLimit(config: Partial<RateLimitConfig> = {}) {
  return rateLimit({
    maxRequests: DEFAULT_RATE_LIMIT_MAX_REQUESTS,
    windowSeconds: DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
    ...config,
  });
}
