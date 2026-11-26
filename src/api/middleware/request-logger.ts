import type { Context, Next } from "hono";
import { logger } from "../shared/logger";

declare module "hono" {
  interface ContextVariableMap {
    requestId: string;
    timing: RequestTiming;
  }
}

export interface RequestTiming {
  startTime: number;
  endTime?: number;
  duration?: number;
}

function generateRequestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${random}`;
}

/**
 * Request logger middleware
 * Attaches request ID and logs request/response details via structured logger
 */
export async function requestLogger(c: Context<{ Bindings: Env }>, next: Next) {
  const requestId = generateRequestId();
  const startTime = performance.now();

  c.set("requestId", requestId);
  c.set("timing", { startTime });

  const method = c.req.method;
  const url = new URL(c.req.url).pathname;
  const userAgent = c.req.header("user-agent") || "-";

  logger.info(`${method} ${url}`, { requestId, userAgent });

  try {
    await next();
  } finally {
    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);
    const status = c.res?.status || 500;

    c.set("timing", { startTime, endTime, duration });

    const ctx = { requestId, method, url, status };
    if (status >= 500) {
      logger.error(`${method} ${url} ${status} (${duration}ms)`, ctx);
    } else if (status >= 400) {
      logger.warn(`${method} ${url} ${status} (${duration}ms)`, ctx);
    } else {
      logger.info(`${method} ${url} ${status} (${duration}ms)`, ctx);
    }
  }
}

export async function simpleRequestLogger(c: Context<{ Bindings: Env }>, next: Next) {
  const startTime = performance.now();
  const method = c.req.method;
  const url = new URL(c.req.url).pathname;

  await next();

  const duration = Math.round(performance.now() - startTime);
  const status = c.res?.status || 500;
  logger.info(`${method} ${url} ${status} ${duration}ms`);
}

export function getRequestTiming(c: Context): RequestTiming | undefined {
  return c.get("timing");
}

export function getRequestId(c: Context): string | undefined {
  return c.get("requestId");
}
