/**
 * CORS Configuration
 *
 * Custom CORS middleware for auth routes and API routes.
 * Supports both same-origin (combined deployment) and cross-origin (separated deployment) setups.
 *
 * We intentionally use c.header() and explicit preflight Headers instead of Hono's
 * built-in cors() to avoid Cloudflare Workers immutable-header issues on early returns.
 */

import type { MiddlewareHandler } from "hono";

const DEV_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:3000",
];

function parseAllowedOrigins(originsString?: string): string[] {
  if (!originsString) return [];
  return originsString
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function isOriginAllowed(
  requestOrigin: string | undefined,
  requestUrl: string,
  configuredOrigins: string[],
  isDev: boolean
): string | null {
  if (!requestOrigin) {
    return null;
  }

  // Always allow same-origin requests
  try {
    if (new URL(requestUrl).origin === requestOrigin) {
      return requestOrigin;
    }
  } catch {
    // Ignore malformed URL
  }

  const allowedOrigins = isDev
    ? [...DEV_ORIGINS, ...configuredOrigins]
    : configuredOrigins;

  if (allowedOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }

  // Only allow unconfigured origins in development
  if (isDev && allowedOrigins.length === 0) {
    return requestOrigin;
  }

  return null;
}

function createCorsMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const requestOrigin = c.req.header("origin");
    const configuredOrigins = parseAllowedOrigins(
      (c.env as { ALLOWED_ORIGINS?: string } | undefined)?.ALLOWED_ORIGINS
    );
    const isDev =
      ((c.env as { NODE_ENV?: string } | undefined)?.NODE_ENV) !== "production";

    const allowOrigin = isOriginAllowed(
      requestOrigin,
      c.req.url,
      configuredOrigins,
      isDev
    );

    if (allowOrigin) {
      c.header("Access-Control-Allow-Origin", allowOrigin);
      c.header("Access-Control-Allow-Credentials", "true");
      c.header("Vary", "Origin");
    }

    if (c.req.method === "OPTIONS") {
      const preflightHeaders = new Headers();
      if (allowOrigin) {
        preflightHeaders.set("Access-Control-Allow-Origin", allowOrigin);
        preflightHeaders.set("Access-Control-Allow-Credentials", "true");
        preflightHeaders.set("Vary", "Origin");
      }
      preflightHeaders.set(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, PATCH, OPTIONS"
      );
      preflightHeaders.set(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-API-Key"
      );
      preflightHeaders.set(
        "Access-Control-Expose-Headers",
        "Content-Length, X-Request-ID"
      );
      preflightHeaders.set("Access-Control-Max-Age", "600");
      return new Response(null, {
        status: 204,
        statusText: "No Content",
        headers: preflightHeaders,
      });
    }

    await next();
  };
}

export const authCors: MiddlewareHandler = createCorsMiddleware();
export const apiCors: MiddlewareHandler = createCorsMiddleware();
