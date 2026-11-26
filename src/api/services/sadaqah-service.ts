/**
 * Sadaqah Service
 *
 * Business logic for sadaqah operations.
 * Supports creating multiple separate rows when amount > 1.
 */

import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { getDbFromContext, type Database } from "../../db";
import { BaseService } from "./base-service";
import {
  SadaqahRepository,
  BoxRepository,
  CurrencyRepository,
} from "../repositories";
import type { TotalValueExtra } from "../repositories/box.repository";
import { ExchangeRateService } from "./exchange-rate-service";
import type { RateProviderConfig } from "./rate-providers";
import { sadaqahs, boxes } from "../../db/schema";
import type { Sadaqah, Box } from "../schemas";
import { DEFAULT_PAGE, DEFAULT_LIMIT, DEFAULT_BASE_CURRENCY_CODE } from "../config/constants";
import {
  DEFAULT_SADAQAH_VALUE,
  DEFAULT_SADAQAH_AMOUNT,
  MAX_SADAQAH_AMOUNT,
} from "../domain/constants";
import { generateSadaqahId } from "../shared/id-generator";
import { dbBatch } from "../shared/transaction";
import { ValidationError } from "../errors";
import { logger } from "../shared/logger";

export interface AddSadaqahInput {
  amount?: number;
  value?: number;
  currencyId?: string;
  metadata?: Record<string, string>;
}

export interface ListSadaqahsOptions {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
}

export interface AddSadaqahResult {
  sadaqahs: Sadaqah[];
  updatedBox: Box;
}

export interface DeleteSadaqahResult {
  deleted: boolean;
  updatedBox?: Box;
}

interface CurrencyRateInfo {
  id: string;
  code: string;
  name: string;
  usdValue?: number | null;
}

// SQLite/D1 caps bound parameters per statement (~100 params); 6 columns per row -> 15 rows per INSERT
const SADAQAH_INSERT_CHUNK_SIZE = 15;

/**
 * Convert a value from one currency to another using USD as the pivot.
 * Returns null when either currency lacks a valid USD rate.
 */
export function convertCurrency(
  value: number,
  fromCurrency: { code: string; usdValue?: number | null },
  toCurrency: { code: string; usdValue?: number | null }
): number | null {
  if (!fromCurrency.usdValue || !toCurrency.usdValue) {
    return null;
  }
  return (value * fromCurrency.usdValue) / toCurrency.usdValue;
}

export class SadaqahService extends BaseService {
  private readonly sadaqahRepo = new SadaqahRepository(this.db);
  private readonly boxRepo = new BoxRepository(this.db);
  private readonly currencyRepo = new CurrencyRepository(this.db);
  private readonly rateService: ExchangeRateService;

  constructor(db: Database, env?: RateProviderConfig) {
    super(db);
    this.rateService = new ExchangeRateService(db, env);
  }

  /**
   * Fetch currency and attempt to populate its usdValue if missing (respecting 1h cooldown).
   */
  private async getCurrencyWithRate(
    currencyId: string,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<CurrencyRateInfo> {
    const currency = await this.currencyRepo.findById(currencyId);
    if (!currency) {
      throw new ValidationError(`Currency not found: ${currencyId}`);
    }

    if (currency.usdValue !== null && currency.usdValue !== undefined) {
      return currency;
    }

    const canFetch = await this.rateService.canFetchRateForCurrency(currency.code);
    if (!canFetch) {
      logger.info("Currency rate fetch skipped (cooldown active)", {
        currencyId,
        code: currency.code,
      });
      return currency;
    }

    logger.info("Fetching rate for currency", { currencyId, code: currency.code });

    try {
      const result = await this.rateService.fetchRatesForCurrencies([currency.code]);
      const usdValue = result.usdRates.get(currency.code);

      if (usdValue !== undefined) {
        const bgUpdate = this.rateService.updateCurrencyValues().catch((err) => {
          logger.error(
            "Background rate update failed",
            { currencyId },
            err instanceof Error ? err : new Error(String(err))
          );
        });

        if (waitUntil) {
          waitUntil(bgUpdate);
        } else {
          await bgUpdate;
        }

        const { currencyCache } = await import("../shared/cache");
        currencyCache.clear();

        return { ...currency, usdValue };
      }

      logger.warn("Currency rate not found, marked for cooldown", {
        code: currency.code,
        currencyId,
      });
      return currency;
    } catch (error) {
      logger.error(
        "Failed to fetch rate, value will be stored in totalValueExtra",
        { currencyId },
        error instanceof Error ? error : new Error(String(error))
      );
      return currency;
    }
  }

  private async resolveBaseCurrency(
    box: Box,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<CurrencyRateInfo> {
    if (box.baseCurrency) {
      const base: CurrencyRateInfo = {
        id: box.baseCurrency.id,
        code: box.baseCurrency.code,
        name: box.baseCurrency.name,
        usdValue: box.baseCurrency.usdValue ?? null,
      };
      if (base.usdValue === null && box.baseCurrencyId) {
        return this.getCurrencyWithRate(box.baseCurrencyId, waitUntil);
      }
      return base;
    }
    if (box.baseCurrencyId) {
      return this.getCurrencyWithRate(box.baseCurrencyId, waitUntil);
    }
    throw new ValidationError("Box has no base currency set");
  }

  /**
   * Add one or more sadaqahs to a box.
   * When amount > 1, creates `amount` separate rows in `sadaqah` and increments `box.count` by `amount`.
   */
  async addSadaqah(
    boxId: string,
    input: AddSadaqahInput,
    userId: string,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<AddSadaqahResult | null> {
    const box = await this.boxRepo.findByIdWithRelations(boxId, userId);
    if (!box) return null;

    const count = Math.min(
      Math.max(1, Math.floor(input.amount ?? DEFAULT_SADAQAH_AMOUNT)),
      MAX_SADAQAH_AMOUNT
    );
    const unitValue = input.value ?? DEFAULT_SADAQAH_VALUE;
    const totalInputValue = unitValue * count;

    let currencyId = input.currencyId || box.baseCurrencyId || null;
    if (!currencyId) {
      const defaultCurrency = await this.currencyRepo.findByCode(DEFAULT_BASE_CURRENCY_CODE);
      currencyId = defaultCurrency?.id ?? "cur_100";
    }

    const sadaqahCurrency = await this.getCurrencyWithRate(currencyId, waitUntil);
    const baseCurrency = await this.resolveBaseCurrency(box, waitUntil);

    let totalValueInBaseCurrency: number | null = null;
    let shouldStoreInExtra = false;

    if (currencyId === box.baseCurrencyId) {
      totalValueInBaseCurrency = totalInputValue;
    } else {
      const converted = convertCurrency(totalInputValue, sadaqahCurrency, baseCurrency);
      if (converted === null) {
        shouldStoreInExtra = true;
        logger.info("Cannot convert currency, storing in totalValueExtra", {
          sadaqahCurrency: sadaqahCurrency.code,
          baseCurrency: baseCurrency.code,
          totalInputValue,
        });
      } else {
        totalValueInBaseCurrency = converted;
      }
    }

    const timestamp = new Date();
    const createdRows: Sadaqah[] = [];
    const insertRows: Array<{
      id: string;
      boxId: string;
      value: number;
      currencyId: string;
      userId: string;
      createdAt: Date;
    }> = [];

    for (let i = 0; i < count; i++) {
      const id = generateSadaqahId(count > 1 ? i : undefined);
      insertRows.push({
        id,
        boxId,
        value: unitValue,
        currencyId,
        userId,
        createdAt: timestamp,
      });
      createdRows.push({
        id,
        boxId,
        value: unitValue,
        currencyId,
        userId,
        createdAt: timestamp.toISOString(),
      });
    }

    await dbBatch(this.db, async (b) => {
      for (let i = 0; i < insertRows.length; i += SADAQAH_INSERT_CHUNK_SIZE) {
        const chunk = insertRows.slice(i, i + SADAQAH_INSERT_CHUNK_SIZE);
        b.add(this.db.insert(sadaqahs).values(chunk));
      }

      const newCount = box.count + count;
      const boxCurrencyId = box.currencyId || currencyId;

      if (shouldStoreInExtra) {
        const currentExtra = box.totalValueExtra || {};
        const existingEntry = currentExtra[currencyId];
        const newTotal = (existingEntry?.total || 0) + totalInputValue;

        const newTotalValueExtra: TotalValueExtra = {
          ...currentExtra,
          [currencyId]: {
            total: newTotal,
            code: sadaqahCurrency.code,
            name: sadaqahCurrency.name,
          },
        };

        b.add(
          this.db
            .update(boxes)
            .set({
              count: newCount,
              totalValueExtra: newTotalValueExtra,
              currencyId: boxCurrencyId,
              updatedAt: timestamp,
            })
            .where(eq(boxes.id, boxId))
        );
      } else {
        const newTotalValue = box.totalValue + (totalValueInBaseCurrency || 0);
        b.add(
          this.db
            .update(boxes)
            .set({
              count: newCount,
              totalValue: newTotalValue,
              currencyId: boxCurrencyId,
              updatedAt: timestamp,
            })
            .where(eq(boxes.id, boxId))
        );
      }
    });

    const updatedBox = await this.boxRepo.findByIdWithRelations(boxId, userId);

    return {
      sadaqahs: createdRows,
      updatedBox: updatedBox!,
    };
  }

  /**
   * List sadaqahs for a box with pagination (requires box ownership verification)
   */
  async listSadaqahs(
    boxId: string,
    options: ListSadaqahsOptions = {},
    userId: string
  ): Promise<{ sadaqahs: Sadaqah[]; total: number } | null> {
    const { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, from, to } = options;

    const box = await this.boxRepo.findById(boxId, userId);
    if (!box) {
      return null;
    }

    return this.sadaqahRepo.findByBoxIdWithRelations(boxId, {
      page,
      limit,
      from,
      to,
    });
  }

  /**
   * Delete a sadaqah and update box counters/totals
   */
  async deleteSadaqah(
    sadaqahId: string,
    userId: string
  ): Promise<DeleteSadaqahResult> {
    const sadaqah = await this.sadaqahRepo.findById(sadaqahId);
    if (!sadaqah || sadaqah.userId !== userId) {
      return { deleted: false };
    }

    const box = await this.boxRepo.findByIdWithRelations(sadaqah.boxId, userId);
    if (!box) {
      return { deleted: false };
    }

    const extraEntry = box.totalValueExtra?.[sadaqah.currencyId];
    const sadaqahCurrency = await this.getCurrencyWithRate(sadaqah.currencyId).catch(() => null);
    const baseCurrency = await this.resolveBaseCurrency(box).catch(() => null);

    let valueInBaseCurrency: number | null = null;
    if (sadaqah.currencyId === box.baseCurrencyId) {
      valueInBaseCurrency = sadaqah.value;
    } else if (sadaqahCurrency && baseCurrency) {
      valueInBaseCurrency = convertCurrency(sadaqah.value, sadaqahCurrency, baseCurrency);
    }

    // Prefer subtracting from totalValueExtra when entry exists and either rate is unavailable or extra covers it while totalValue doesn't
    const shouldSubtractFromExtra =
      extraEntry !== undefined &&
      (valueInBaseCurrency === null ||
        (extraEntry.total >= sadaqah.value && box.totalValue < valueInBaseCurrency));

    await dbBatch(this.db, async (b) => {
      b.add(this.db.delete(sadaqahs).where(eq(sadaqahs.id, sadaqahId)));

      const newCount = Math.max(0, box.count - 1);

      if (shouldSubtractFromExtra && box.totalValueExtra) {
        const currentExtra = { ...box.totalValueExtra };
        const currentEntry = currentExtra[sadaqah.currencyId];

        if (currentEntry) {
          const newTotal = currentEntry.total - sadaqah.value;
          if (newTotal <= 0) {
            delete currentExtra[sadaqah.currencyId];
          } else {
            currentExtra[sadaqah.currencyId] = {
              ...currentEntry,
              total: newTotal,
            };
          }
        }

        const newTotalValueExtra =
          Object.keys(currentExtra).length > 0 ? currentExtra : null;

        b.add(
          this.db
            .update(boxes)
            .set({
              count: newCount,
              totalValueExtra: newTotalValueExtra,
              updatedAt: new Date(),
            })
            .where(eq(boxes.id, sadaqah.boxId))
        );
      } else {
        const newTotalValue = Math.max(0, box.totalValue - (valueInBaseCurrency || 0));

        b.add(
          this.db
            .update(boxes)
            .set({
              count: newCount,
              totalValue: newTotalValue,
              updatedAt: new Date(),
            })
            .where(eq(boxes.id, sadaqah.boxId))
        );
      }
    });

    const updatedBox = await this.boxRepo.findByIdWithRelations(sadaqah.boxId, userId);

    return { deleted: true, updatedBox: updatedBox || undefined };
  }

  /**
   * Get a single sadaqah by ID
   */
  async getSadaqah(sadaqahId: string, userId?: string): Promise<Sadaqah | null> {
    const sadaqah = await this.sadaqahRepo.findByIdWithRelations(sadaqahId);
    if (!sadaqah) return null;
    if (userId && sadaqah.userId !== userId) return null;
    return sadaqah;
  }
}

export function getSadaqahService(c: Context<{ Bindings: Env }>): SadaqahService {
  const env = c.env as unknown as RateProviderConfig;
  return new SadaqahService(getDbFromContext(c), env);
}
