/**
 * Currency Type endpoints
 */

import type { Context } from "hono";
import { requireAuth, requireAdmin, Errors } from "../middleware";
import { getCurrencyTypeService } from "../services";
import {
  getParams,
  getBody,
  jsonSuccess,
  type RouteDefinition,
} from "../shared/route-builder";

import * as routes from "./currency-types.routes";

export const listHandler = async (c: Context<{ Bindings: Env }>) => {
  const currencyTypes = await getCurrencyTypeService(c).listCurrencyTypes();
  return jsonSuccess(c, { currencyTypes });
};

export const createHandler = async (c: Context<{ Bindings: Env }>) => {
  const body = getBody<{ name: string; description?: string }>(c);

  const currencyType = await getCurrencyTypeService(c).createCurrencyType({
    name: body.name,
    description: body.description,
  });
  return jsonSuccess(c, { currencyType }, 201);
};

export const getHandler = async (c: Context<{ Bindings: Env }>) => {
  const { currencyTypeId } = getParams<{ currencyTypeId: string }>(c);
  const currencyType = await getCurrencyTypeService(c).getCurrencyType(currencyTypeId);

  if (!currencyType) {
    throw Errors.notFound("CurrencyType", currencyTypeId);
  }

  return jsonSuccess(c, { currencyType });
};

export const deleteHandler = async (c: Context<{ Bindings: Env }>) => {
  const { currencyTypeId } = getParams<{ currencyTypeId: string }>(c);
  const deleted = await getCurrencyTypeService(c).deleteCurrencyType(currencyTypeId);

  if (!deleted) {
    throw Errors.notFound("CurrencyType", currencyTypeId);
  }

  return jsonSuccess(c, { deleted: true });
};

export const currencyTypeRouteDefinitions: RouteDefinition[] = [
  { route: routes.listRoute, handler: listHandler, middleware: [requireAuth] },
  { route: routes.createRoute, handler: createHandler, middleware: [requireAuth, requireAdmin] },
  { route: routes.getRoute, handler: getHandler, middleware: [requireAuth] },
  { route: routes.deleteRoute, handler: deleteHandler, middleware: [requireAuth, requireAdmin] },
];
