/**
 * API Routes
 *
 * Single source of truth for all route registrations and OpenAPI metadata.
 */

import type { OpenAPIHono } from "@hono/zod-openapi";
import { registerRoutes as registerRouteGroup, type RouteDefinition } from "./shared/route-builder";

import { healthRouteDefinitions } from "./endpoints/health";
import { statsRouteDefinitions } from "./endpoints/stats";
import { boxRouteDefinitions } from "./endpoints/boxes";
import { sadaqahRouteDefinitions } from "./endpoints/sadaqahs";
import { currencyRouteDefinitions } from "./endpoints/currencies";
import { currencyTypeRouteDefinitions } from "./endpoints/currency-types";

export const allRouteDefinitions: RouteDefinition[] = [
  ...healthRouteDefinitions,
  ...statsRouteDefinitions,
  ...boxRouteDefinitions,
  ...sadaqahRouteDefinitions,
  ...currencyTypeRouteDefinitions,
  ...currencyRouteDefinitions,
];

export const allRouteMetadata = allRouteDefinitions.map((def) => def.route);

export function registerRoutes(app: OpenAPIHono<{ Bindings: Env }>): void {
  registerRouteGroup(app, allRouteDefinitions);
}

export { healthRouteDefinitions } from "./endpoints/health";
export { statsRouteDefinitions } from "./endpoints/stats";
export { boxRouteDefinitions } from "./endpoints/boxes";
export { sadaqahRouteDefinitions } from "./endpoints/sadaqahs";
