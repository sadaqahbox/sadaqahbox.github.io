/**
 * Main API Application
 *
 * Sets up the OpenAPIHono app with OpenAPI documentation,
 * middleware, KV-backed rate limiting, and route registration.
 */

import { OpenAPIHono } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";

import { requestLogger, errorHandler, securityHeaders, apiRateLimit } from "./middleware";
import { registerRoutes } from "./routes";

import { openApiConfig, scalarConfig } from "./config/openapi";
import { apiCors } from "./setup/cors";
import { handleAuthRoute } from "./setup/auth";

// ============== App Initialization ==============

const app = new OpenAPIHono<{ Bindings: Env }>();

// ============== Middleware Setup ==============

// CORS for all API & auth routes
app.use("/api/*", apiCors);

// Global middleware
app.use("*", securityHeaders());
app.use("*", requestLogger);
app.use("*", errorHandler);

// KV-backed rate limiting for API routes (auth has its own KV rate limiting in better-auth)
app.use(
  "/api/*",
  apiRateLimit({
    skipPaths: ["/api/auth/", "/api/health", "/api/docs", "/api/open-api"],
  })
);

// ============== Route Handlers ==============

// Auth routes - handled by better-auth
app.all("/api/auth/*", handleAuthRoute);

// API routes (OpenAPI documented) - centralized in routes.ts
registerRoutes(app);

// ============== Documentation ==============

app.doc("/api/open-api", openApiConfig);
app.get("/api/docs", Scalar(scalarConfig));

// ============== SPA Fallback ==============

app.get("/*", async (c) => {
  const path = c.req.path;

  // API routes should 404 if not matched
  if (path.startsWith("/api/") || path === "/doc") {
    return c.notFound();
  }

  // For SPA routes (no file extension), serve index.html
  if (!path.includes(".")) {
    return c.env.ASSETS.fetch(new Request(`${new URL(c.req.url).origin}/index.html`));
  }

  // Try to serve static assets directly
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
