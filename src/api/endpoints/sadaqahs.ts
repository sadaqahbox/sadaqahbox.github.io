/**
 * Sadaqah endpoints
 */

import type { Context } from "hono";
import { requireAuth, getCurrentUser, Errors } from "../middleware";
import { getSadaqahService, type AddSadaqahInput } from "../services";
import {
  getParams,
  getQuery,
  getBody,
  jsonSuccess,
  type RouteDefinition,
} from "../shared/route-builder";

import * as routes from "./sadaqahs.routes";

// List Sadaqahs (enforces box ownership)
export const listHandler = async (c: Context<{ Bindings: Env }>) => {
  const user = getCurrentUser(c);
  const { boxId } = getParams<{ boxId: string }>(c);
  const query = getQuery<{ page: number; limit: number }>(c);

  const result = await getSadaqahService(c).listSadaqahs(
    boxId,
    { page: query.page, limit: query.limit },
    user.id
  );

  if (!result) {
    throw Errors.notFound("Box", boxId);
  }

  return jsonSuccess(c, {
    sadaqahs: result.sadaqahs,
    total: result.total,
  });
};

// Add Sadaqah (creates `amount` separate rows when amount > 1)
export const createHandler = async (c: Context<{ Bindings: Env }>) => {
  const user = getCurrentUser(c);
  const { boxId } = getParams<{ boxId: string }>(c);
  const body = getBody<AddSadaqahInput>(c);
  const execCtx = (c as { executionCtx?: { waitUntil?: (p: Promise<unknown>) => void } })
    .executionCtx;
  const waitUntil = execCtx?.waitUntil ? execCtx.waitUntil.bind(execCtx) : undefined;

  const result = await getSadaqahService(c).addSadaqah(boxId, body, user.id, waitUntil);

  if (!result) {
    throw Errors.notFound("Box", boxId);
  }

  return jsonSuccess(
    c,
    {
      sadaqahs: result.sadaqahs,
      box: {
        id: result.updatedBox.id,
        name: result.updatedBox.name,
        description: result.updatedBox.description,
        count: result.updatedBox.count,
        totalValue: result.updatedBox.totalValue,
        totalValueExtra: result.updatedBox.totalValueExtra,
        currencyId: result.updatedBox.currencyId,
        currency: result.updatedBox.currency ?? null,
        baseCurrencyId: result.updatedBox.baseCurrencyId,
        baseCurrency: result.updatedBox.baseCurrency ?? null,
        createdAt: result.updatedBox.createdAt,
        updatedAt: result.updatedBox.updatedAt,
      },
      message:
        result.sadaqahs.length > 1
          ? `${result.sadaqahs.length} sadaqahs added successfully`
          : "Sadaqah added successfully",
    },
    201
  );
};

// Delete Sadaqah
export const deleteHandler = async (c: Context<{ Bindings: Env }>) => {
  const user = getCurrentUser(c);
  const { sadaqahId } = getParams<{ sadaqahId: string }>(c);

  const result = await getSadaqahService(c).deleteSadaqah(sadaqahId, user.id);

  if (!result.deleted) {
    throw Errors.notFound("Sadaqah", sadaqahId);
  }

  return jsonSuccess(c, {
    deleted: true,
    updatedBox: result.updatedBox
      ? {
          id: result.updatedBox.id,
          name: result.updatedBox.name,
          count: result.updatedBox.count,
          totalValue: result.updatedBox.totalValue,
          currencyId: result.updatedBox.currencyId,
        }
      : undefined,
  });
};

export const sadaqahRouteDefinitions: RouteDefinition[] = [
  { route: routes.listRoute, handler: listHandler, middleware: [requireAuth] },
  { route: routes.createRoute, handler: createHandler, middleware: [requireAuth] },
  { route: routes.deleteRoute, handler: deleteHandler, middleware: [requireAuth] },
];
