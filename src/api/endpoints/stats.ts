/**
 * Stats endpoints
 */

import type { Context } from "hono";
import { requireAuth, getCurrentUser } from "../middleware";
import { getStatsService } from "../services";
import { statsRoute } from "./stats.routes";
import { jsonSuccess, type RouteDefinition } from "../shared/route-builder";

export { statsRoute };

export const statsHandler = async (c: Context<{ Bindings: Env }>) => {
  const user = getCurrentUser(c);
  const stats = await getStatsService(c).getUserStats(user.id);
  return jsonSuccess(c, { stats });
};

export const statsRouteDefinitions: RouteDefinition[] = [
  { route: statsRoute, handler: statsHandler, middleware: [requireAuth] },
];
