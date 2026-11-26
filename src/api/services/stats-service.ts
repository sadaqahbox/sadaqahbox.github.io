/**
 * Stats Service
 *
 * Aggregates user statistics using SQL counts and normalizes totalValue in XAU,
 * with optional conversion to the user's preferred currency.
 */

import { eq } from "drizzle-orm";
import { BaseService, createServiceFactory } from "./base-service";
import {
  BoxRepository,
  SadaqahRepository,
  CurrencyRepository,
  CurrencyTypeRepository,
} from "../repositories";
import type { TotalValueExtra } from "../repositories/box.repository";
import type { ConvertedTotal, PrimaryCurrency, Stats } from "../schemas";
import { DEFAULT_BASE_CURRENCY_CODE } from "../config/constants";

export class StatsService extends BaseService {
  private readonly boxRepo = new BoxRepository(this.db);
  private readonly sadaqahRepo = new SadaqahRepository(this.db);
  private readonly currencyRepo = new CurrencyRepository(this.db);
  private readonly currencyTypeRepo = new CurrencyTypeRepository(this.db);

  async getUserStats(userId: string): Promise<Stats> {
    const [boxes, sadaqahSummary, xauCurrency, currencyTypes, userRecord] = await Promise.all([
      this.boxRepo.findByUserIdWithRelations(userId),
      this.sadaqahRepo.getUserSummaryStats(userId),
      this.currencyRepo.findByCode(DEFAULT_BASE_CURRENCY_CODE),
      this.currencyTypeRepo.findAll(),
      this.db.query.users.findFirst({
        where: (users) => eq(users.id, userId),
        columns: { preferredCurrencyId: true },
      }),
    ]);

    const typeNameById = new Map(currencyTypes.map((t) => [t.id, t.name]));

    let totalValueXau = 0;
    const aggregatedExtra: TotalValueExtra = {};

    const addExtra = (currencyId: string, code: string, name: string, amount: number) => {
      if (amount <= 0) return;
      const existing = aggregatedExtra[currencyId];
      aggregatedExtra[currencyId] = existing
        ? { ...existing, total: existing.total + amount }
        : { total: amount, code, name };
    };

    for (const box of boxes) {
      if (box.totalValue > 0) {
        const base = box.baseCurrency;
        if (!base || base.code === DEFAULT_BASE_CURRENCY_CODE) {
          totalValueXau += box.totalValue;
        } else if (base.usdValue && xauCurrency?.usdValue) {
          totalValueXau += box.totalValue * (base.usdValue / xauCurrency.usdValue);
        } else {
          addExtra(base.id, base.code, base.name, box.totalValue);
        }
      }

      if (box.totalValueExtra) {
        for (const [currencyId, entry] of Object.entries(box.totalValueExtra)) {
          addExtra(currencyId, entry.code, entry.name, entry.total);
        }
      }
    }

    const primaryCurrency: PrimaryCurrency | null = xauCurrency
      ? {
          id: xauCurrency.id,
          code: xauCurrency.code,
          name: xauCurrency.name,
          symbol: xauCurrency.symbol || undefined,
          currencyTypeId: xauCurrency.currencyTypeId || undefined,
          currencyTypeName: xauCurrency.currencyTypeId
            ? typeNameById.get(xauCurrency.currencyTypeId)
            : undefined,
          usdValue: xauCurrency.usdValue,
        }
      : null;

    let convertedTotal: ConvertedTotal | null = null;
    if (
      userRecord?.preferredCurrencyId &&
      xauCurrency?.usdValue &&
      userRecord.preferredCurrencyId !== xauCurrency.id
    ) {
      const preferred = await this.currencyRepo.findById(userRecord.preferredCurrencyId);
      if (preferred?.usdValue) {
        const rate = xauCurrency.usdValue / preferred.usdValue;
        convertedTotal = {
          value: totalValueXau * rate,
          rate,
          currency: {
            id: preferred.id,
            code: preferred.code,
            name: preferred.name,
            symbol: preferred.symbol || undefined,
            currencyTypeId: preferred.currencyTypeId || undefined,
            currencyTypeName: preferred.currencyTypeId
              ? typeNameById.get(preferred.currencyTypeId)
              : undefined,
            usdValue: preferred.usdValue,
          },
        };
      }
    }

    return {
      totalBoxes: boxes.length,
      totalSadaqahs: sadaqahSummary.totalSadaqahs,
      totalValue: totalValueXau,
      totalValueExtra: Object.keys(aggregatedExtra).length > 0 ? aggregatedExtra : undefined,
      uniqueCurrencies: sadaqahSummary.uniqueCurrencies,
      primaryCurrency,
      convertedTotal,
    };
  }
}

export const getStatsService = createServiceFactory(StatsService);
