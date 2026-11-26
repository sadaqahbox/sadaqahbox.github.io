/**
 * Exchange Rate Service
 *
 * Fetches currency rates and gold prices from multiple free APIs with fallback support.
 * Implements granular per-currency rate limiting.
 * Instantiated per-request (no module-level DB singleton) for Cloudflare Workers safety.
 */

import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { getDbFromContext, type Database } from "../../db";
import { currencies, currencyRateAttempts } from "../../db/schema";
import { CurrencyRepository } from "../repositories/currency.repository";
import { CurrencyRateAttemptRepository } from "../repositories/currency-rate-attempt.repository";
import { currencyCache } from "../shared/cache";
import { logger } from "../shared/logger";
import {
  CRYPTO_CODE_SET,
  fetchFromCoinGecko,
  fetchFromCryptoCompare,
  fetchFromExchangeRateAPI,
  fetchFromExchangerateHost,
  fetchFromFawazAhmed0,
  fetchFromFrankfurter,
  fetchGoldFromGoldAPI,
  fetchGoldFromGoldPrice,
  fetchGoldFromMetalsLive,
  type ProviderApiResponse,
  type RateProviderConfig,
} from "./rate-providers";

const COOLDOWN_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface RateResult {
  success: boolean;
  usdRates: Map<string, number>;
  goldPriceUsd: number;
  errors: string[];
  fromCache: string[];
  newlyFetched: string[];
  notFound: string[];
}

export interface CurrencyRate {
  code: string;
  usdValue: number;
  source: string;
}

export function calculateGoldValue(usdValue: number, xauUsdValue: number): number {
  if (xauUsdValue <= 0) return 0;
  return usdValue / xauUsdValue;
}

export function calculateGoldGrams(
  amount: number,
  currencyUsdValue: number | null,
  xauUsdValue: number | null
): number {
  if (!currencyUsdValue || currencyUsdValue <= 0 || !xauUsdValue || xauUsdValue <= 0) return 0;
  return (amount * currencyUsdValue) / xauUsdValue;
}

export function convertGoldToCurrency(
  goldGrams: number,
  currencyUsdValue: number | null,
  xauUsdValue: number | null
): number {
  if (!currencyUsdValue || currencyUsdValue <= 0 || !xauUsdValue || xauUsdValue <= 0) return 0;
  return (goldGrams * xauUsdValue) / currencyUsdValue;
}

function getRuntimeProviderConfig(env?: RateProviderConfig): RateProviderConfig {
  const procEnv: Record<string, string | undefined> =
    typeof process !== "undefined" ? process.env : {};
  return {
    GOLD_API_TOKEN: env?.GOLD_API_TOKEN || procEnv.GOLD_API_TOKEN || "",
    COINGECKO_API_KEY: env?.COINGECKO_API_KEY || procEnv.COINGECKO_API_KEY || "",
    CRYPTOCOMPARE_API_KEY: env?.CRYPTOCOMPARE_API_KEY || procEnv.CRYPTOCOMPARE_API_KEY || "",
  };
}

export class ExchangeRateService {
  private readonly currencyRepo: CurrencyRepository;
  private readonly attemptRepo: CurrencyRateAttemptRepository;
  private readonly config: RateProviderConfig;

  constructor(private readonly db: Database, env?: RateProviderConfig) {
    this.currencyRepo = new CurrencyRepository(db);
    this.attemptRepo = new CurrencyRateAttemptRepository(db);
    this.config = getRuntimeProviderConfig(env);
  }

  async canFetchRateForCurrency(currencyCode: string): Promise<boolean> {
    const currency = await this.currencyRepo.findByCode(currencyCode);
    if (currency?.usdValue != null) {
      return false;
    }
    return this.attemptRepo.shouldAttempt(currencyCode, COOLDOWN_MS);
  }

  async fetchRatesForCurrencies(currencyCodes: string[]): Promise<RateResult> {
    const errors: string[] = [];
    const usdRates = new Map<string, number>();
    const fromCache: string[] = [];
    const newlyFetched: string[] = [];
    const notFound: string[] = [];

    const codes = [
      ...new Set(currencyCodes.map((c) => c.toUpperCase())),
    ];

    const cachedRates = await this.attemptRepo.getAllCachedValues(MAX_CACHE_AGE_MS);
    const remainingCodes: string[] = [];

    for (const code of codes) {
      if (code === "USD") {
        usdRates.set(code, 1);
        fromCache.push(code);
        continue;
      }

      const cached = cachedRates.get(code);
      if (cached !== undefined) {
        usdRates.set(code, cached);
        fromCache.push(code);
        logger.debug(`Using cached rate for ${code}: ${cached}`);
      } else {
        remainingCodes.push(code);
      }
    }

    if (remainingCodes.length === 0) {
      return {
        success: true,
        usdRates,
        goldPriceUsd: 0,
        errors,
        fromCache,
        newlyFetched,
        notFound,
      };
    }

    const codesNeedingAttempt = await this.attemptRepo.getCodesNeedingAttempt(
      remainingCodes,
      COOLDOWN_MS
    );
    const inCooldown = remainingCodes.filter((c) => !codesNeedingAttempt.includes(c));

    for (const code of inCooldown) {
      notFound.push(code);
      logger.debug(`Currency ${code} in cooldown, skipping API call`);
    }

    if (codesNeedingAttempt.length === 0) {
      return {
        success: usdRates.size > 0,
        usdRates,
        goldPriceUsd: 0,
        errors: [...errors, "All currencies in cooldown"],
        fromCache,
        newlyFetched,
        notFound,
      };
    }

    const apiResults = await this.fetchFromProviders(codesNeedingAttempt);

    for (const [code, rate] of apiResults.rates) {
      usdRates.set(code, rate);
      if (codesNeedingAttempt.includes(code)) {
        newlyFetched.push(code);
      }
    }

    const notFoundCodes = codesNeedingAttempt.filter(
      (code) => !apiResults.rates.has(code)
    );
    for (const code of notFoundCodes) {
      notFound.push(code);
    }

    if (notFoundCodes.length > 0) {
      await this.attemptRepo.recordBatchNotFound(notFoundCodes);
    }

    return {
      success: usdRates.size > 0,
      usdRates,
      goldPriceUsd: 0,
      errors: apiResults.errors.length > 0 ? apiResults.errors : errors,
      fromCache,
      newlyFetched,
      notFound,
    };
  }

  private async tryProviderSequence(
    fetchers: Array<{ name: string; fetch: () => Promise<ProviderApiResponse> }>
  ): Promise<{ rates: Map<string, number>; errors: string[]; source: string }> {
    const errors: string[] = [];

    for (const api of fetchers) {
      try {
        logger.info(`Trying API: ${api.name}`);
        const response = await api.fetch();
        if (response && response.rates.size > 0) {
          return { rates: response.rates, errors: [], source: response.source };
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.warn(`${api.name} failed: ${errorMsg}`);
        errors.push(`${api.name}: ${errorMsg}`);
      }
    }

    return { rates: new Map(), errors, source: "" };
  }

  private async fetchFromProviders(
    codes: string[]
  ): Promise<{ rates: Map<string, number>; errors: string[] }> {
    const allRates = new Map<string, number>();
    const errors: string[] = [];
    const foundCodes = new Set<string>();
    const needsCrypto = codes.some((c) => CRYPTO_CODE_SET.has(c));

    const fiatResults = await this.tryProviderSequence([
      { name: "fawazahmed0", fetch: fetchFromFawazAhmed0 },
      { name: "exchangerate-api", fetch: fetchFromExchangeRateAPI },
      { name: "frankfurter", fetch: fetchFromFrankfurter },
      { name: "exchangerate-host", fetch: fetchFromExchangerateHost },
    ]);

    for (const [code, rate] of fiatResults.rates) {
      if (!allRates.has(code)) allRates.set(code, rate);
      if (codes.includes(code)) foundCodes.add(code);
    }
    errors.push(...fiatResults.errors);

    const allFound = codes.every((c) => foundCodes.has(c));

    if (needsCrypto && !allFound) {
      const cryptoResults = await this.tryProviderSequence([
        {
          name: "cryptocompare",
          fetch: () => fetchFromCryptoCompare(this.config.CRYPTOCOMPARE_API_KEY),
        },
        {
          name: "coingecko",
          fetch: () => fetchFromCoinGecko(this.config.COINGECKO_API_KEY),
        },
      ]);

      for (const [code, rate] of cryptoResults.rates) {
        if (!allRates.has(code)) allRates.set(code, rate);
        if (codes.includes(code)) foundCodes.add(code);
      }
      errors.push(...cryptoResults.errors);
    }

    if (allRates.size > 0) {
      await this.batchSaveRates(allRates, fiatResults.source || "unknown");
    }

    return { rates: allRates, errors };
  }

  private async batchSaveRates(rates: Map<string, number>, source: string): Promise<void> {
    if (rates.size === 0) return;

    const results: Array<{
      code: string;
      found: boolean;
      usdValue?: number;
      sourceApi?: string;
    }> = [];
    for (const [code, usdValue] of rates) {
      results.push({ code, found: true, usdValue, sourceApi: source });
    }
    await this.attemptRepo.recordBatchSuccess(results);
    await this.updateCurrencyRatesBatch(rates);
  }

  async fetchAllRates(): Promise<RateResult> {
    const allCurrencies = await this.currencyRepo.findAll();
    const codes = allCurrencies.map((c) => c.code);
    return this.fetchRatesForCurrencies(codes);
  }

  async fetchGoldPriceUsd(): Promise<number> {
    const goldApis: Array<{ name: string; fetch: () => Promise<number> }> = [];

    if (this.config.GOLD_API_TOKEN) {
      const token = this.config.GOLD_API_TOKEN;
      goldApis.push({ name: "goldapi", fetch: () => fetchGoldFromGoldAPI(token) });
    }

    goldApis.push(
      { name: "metals.live", fetch: fetchGoldFromMetalsLive },
      { name: "goldprice.org", fetch: fetchGoldFromGoldPrice }
    );

    for (const api of goldApis) {
      try {
        const price = await api.fetch();
        if (price > 0) {
          logger.info(`Gold price from ${api.name}: $${price}`);
          return price;
        }
      } catch (error) {
        logger.warn(
          `${api.name} failed for gold price: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return 0;
  }

  async updateCurrencyValues(): Promise<{ updated: number; errors: string[] }> {
    const allCurrencies = await this.currencyRepo.findAll();
    const result = await this.fetchAllRates();
    const updates = new Map<string, number>();

    for (const currency of allCurrencies) {
      const usdValue = result.usdRates.get(currency.code);
      if (usdValue !== undefined) {
        updates.set(currency.id, usdValue);
      }
    }

    if (updates.size > 0) {
      await this.updateCurrencyRatesBatch(updates, true);
    }

    return {
      updated: updates.size,
      errors: result.errors,
    };
  }

  private async updateCurrencyRatesBatch(
    rates: Map<string, number>,
    byId = false
  ): Promise<void> {
    const now = new Date();
    const queries: Array<Promise<unknown>> = [];

    if (byId) {
      for (const [id, usdValue] of rates) {
        queries.push(
          this.db
            .update(currencies)
            .set({ usdValue, lastRateUpdate: now })
            .where(eq(currencies.id, id))
        );
      }
    } else {
      const upperCodes = new Set(Array.from(rates.keys()).map((c) => c.toUpperCase()));
      const allCurrencies = await this.db.select().from(currencies);
      for (const currency of allCurrencies) {
        const upper = currency.code.toUpperCase();
        if (!upperCodes.has(upper)) continue;
        const usdValue = rates.get(upper);
        if (usdValue !== undefined) {
          queries.push(
            this.db
              .update(currencies)
              .set({ usdValue, lastRateUpdate: now })
              .where(eq(currencies.id, currency.id))
          );
        }
      }
    }

    if (queries.length > 0) {
      const dbAny = this.db as unknown as {
        batch?: (q: unknown[]) => Promise<unknown>;
      };
      if (typeof dbAny.batch === "function") {
        await dbAny.batch(queries);
      } else {
        for (const q of queries) {
          await q;
        }
      }
      currencyCache.clear();
    }
  }

  async getUsdValue(currencyId: string): Promise<number | null> {
    const currency = await this.currencyRepo.findById(currencyId);
    return currency?.usdValue ?? null;
  }

  async getUsdValueByCode(currencyCode: string): Promise<number | null> {
    const currency = await this.currencyRepo.findByCode(currencyCode);
    if (currency?.usdValue != null) {
      return currency.usdValue;
    }
    const result = await this.fetchRatesForCurrencies([currencyCode]);
    return result.usdRates.get(currencyCode.toUpperCase()) ?? null;
  }

  async forceRefresh(): Promise<{ updated: number; errors: string[] }> {
    await this.attemptRepo.deleteOlderThan(new Date());
    await this.db.update(currencies).set({ lastRateUpdate: null });
    currencyCache.clear();
    return this.updateCurrencyValues();
  }

  async syncCachedRatesToCurrencies(): Promise<{ updated: number; skipped: number }> {
    const now = new Date();
    let updated = 0;
    let skipped = 0;

    const allAttempts = await this.db
      .select()
      .from(currencyRateAttempts)
      .where(eq(currencyRateAttempts.found, true));

    const allCurrencies = await this.db.select().from(currencies);
    const currencyByCode = new Map(
      allCurrencies.map((c) => [c.code.toUpperCase(), c])
    );

    const updates: Array<Promise<unknown>> = [];

    for (const attempt of allAttempts) {
      if (attempt.usdValue === null) continue;
      const currency = currencyByCode.get(attempt.currencyCode.toUpperCase());
      if (!currency) {
        skipped++;
        continue;
      }

      if (currency.usdValue === null || currency.lastRateUpdate === null) {
        updates.push(
          this.db
            .update(currencies)
            .set({
              usdValue: attempt.usdValue,
              lastRateUpdate: attempt.lastSuccessAt || now,
            })
            .where(eq(currencies.id, currency.id))
        );
        updated++;
      }
    }

    if (updates.length > 0) {
      const dbAny = this.db as unknown as {
        batch?: (q: unknown[]) => Promise<unknown>;
      };
      if (typeof dbAny.batch === "function") {
        await dbAny.batch(updates);
      } else {
        for (const q of updates) {
          await q;
        }
      }
      currencyCache.clear();
    }

    logger.info(`Synced ${updated} currency rates, skipped ${skipped}`);
    return { updated, skipped };
  }

  async getStats() {
    return this.attemptRepo.getStats();
  }
}

export function getExchangeRateService(c: Context<{ Bindings: Env }>): ExchangeRateService {
  const env = c.env as unknown as RateProviderConfig;
  return new ExchangeRateService(getDbFromContext(c), env);
}

export async function scheduleRateUpdate(
  db: Database,
  env?: RateProviderConfig
): Promise<void> {
  const service = new ExchangeRateService(db, env);
  const result = await service.updateCurrencyValues();
  logger.info(`Updated ${result.updated} currencies with rates`, { errors: result.errors });
}
