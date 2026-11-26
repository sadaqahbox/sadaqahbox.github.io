/**
 * Currency endpoints
 */

import type { Context } from "hono";
import { requireAuth, requireAdmin, Errors } from "../middleware";
import { getCurrencyService, getExchangeRateService } from "../services";
import {
  getParams,
  getBody,
  jsonSuccess,
  type RouteDefinition,
} from "../shared/route-builder";

import * as routes from "./currencies.routes";

export const listHandler = async (c: Context<{ Bindings: Env }>) => {
  const currencies = await getCurrencyService(c).listCurrencies();
  return jsonSuccess(c, { currencies });
};

export const createHandler = async (c: Context<{ Bindings: Env }>) => {
  const body = getBody<{
    code: string;
    name: string;
    symbol?: string;
    currencyTypeId?: string;
    usdValue?: number;
  }>(c);

  const currency = await getCurrencyService(c).createCurrency({
    code: body.code,
    name: body.name,
    symbol: body.symbol,
    currencyTypeId: body.currencyTypeId,
    usdValue: body.usdValue,
  });
  return jsonSuccess(c, { currency }, 201);
};

export const getHandler = async (c: Context<{ Bindings: Env }>) => {
  const { currencyId } = getParams<{ currencyId: string }>(c);
  const currency = await getCurrencyService(c).getCurrency(currencyId);

  if (!currency) {
    throw Errors.notFound("Currency", currencyId);
  }

  return jsonSuccess(c, { currency });
};

export const deleteHandler = async (c: Context<{ Bindings: Env }>) => {
  const { currencyId } = getParams<{ currencyId: string }>(c);
  const deleted = await getCurrencyService(c).deleteCurrency(currencyId);

  if (!deleted) {
    throw Errors.notFound("Currency", currencyId);
  }

  return jsonSuccess(c, { deleted: true });
};

export const updateGoldRatesHandler = async (c: Context<{ Bindings: Env }>) => {
  const result = await getExchangeRateService(c).updateCurrencyValues();
  return jsonSuccess(c, {
    updated: result.updated,
    errors: result.errors.length > 0 ? result.errors : undefined,
  });
};

export const syncCachedRatesHandler = async (c: Context<{ Bindings: Env }>) => {
  const result = await getExchangeRateService(c).syncCachedRatesToCurrencies();
  return jsonSuccess(c, result);
};

export const currencyRouteDefinitions: RouteDefinition[] = [
  { route: routes.listRoute, handler: listHandler, middleware: [requireAuth] },
  { route: routes.createRoute, handler: createHandler, middleware: [requireAuth, requireAdmin] },
  { route: routes.getRoute, handler: getHandler, middleware: [requireAuth] },
  { route: routes.deleteRoute, handler: deleteHandler, middleware: [requireAuth, requireAdmin] },
  { route: routes.updateGoldRatesRoute, handler: updateGoldRatesHandler, middleware: [requireAuth, requireAdmin] },
  { route: routes.syncCachedRatesRoute, handler: syncCachedRatesHandler, middleware: [requireAuth, requireAdmin] },
];
