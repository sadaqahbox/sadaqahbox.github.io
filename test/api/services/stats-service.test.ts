/**
 * Behavioral tests for StatsService (XAU normalization & preferred currency conversion)
 */

import { describe, test, expect } from "bun:test";
import { StatsService } from "@/api/services/stats-service";

function createStatsMockDb({
  boxes,
  sadaqahSummary,
  currencies,
  currencyTypes,
  preferredCurrencyId,
}: {
  boxes: unknown[];
  sadaqahSummary: { totalSadaqahs: number; uniqueCurrencies: number };
  currencies: Array<{
    id: string;
    code: string;
    name: string;
    symbol: string | null;
    currencyTypeId: string | null;
    usdValue: number | null;
    lastRateUpdate: Date | null;
  }>;
  currencyTypes: Array<{ id: string; name: string; description: string | null }>;
  preferredCurrencyId?: string | null;
}) {
  return {
    select: (fields?: Record<string, unknown>) => ({
      from: () => {
        // Distinguish sadaqahs summary vs currency/currencyType selects
        if (fields && "totalSadaqahs" in fields) {
          return {
            where: () => Promise.resolve([sadaqahSummary]),
          };
        }
        return {
          where: () => ({
            limit: () => Promise.resolve(currencies.filter((c) => c.code === "XAU" || c.id === preferredCurrencyId)),
          }),
          then: (resolve: (v: unknown) => void) => resolve(currencyTypes),
        };
      },
    }),
    query: {
      boxes: {
        findMany: async () => boxes,
      },
      users: {
        findFirst: async () => ({ preferredCurrencyId: preferredCurrencyId ?? null }),
      },
    },
  } as any;
}

describe("StatsService", () => {
  test("aggregates multi-currency boxes into XAU and converts to preferred currency", async () => {
    const now = new Date();
    const xau = {
      id: "cur_100",
      code: "XAU",
      name: "Gold",
      symbol: "XAU",
      currencyTypeId: "ctyp_3",
      usdValue: 2000,
      lastRateUpdate: now,
    };
    const usd = {
      id: "cur_279",
      code: "USD",
      name: "US Dollar",
      symbol: "$",
      currencyTypeId: "ctyp_1",
      usdValue: 1,
      lastRateUpdate: now,
    };

    const db = {
      select: (fields?: Record<string, unknown>) => ({
        from: (table: unknown) => {
          if (fields && "totalSadaqahs" in fields) {
            return {
              where: async () => [{ totalSadaqahs: 5, uniqueCurrencies: 2 }],
            };
          }
          // currencyTypes vs currencies
          return {
            where: () => ({
              limit: async () => {
                // First findByCode("XAU") returns XAU, findById("cur_279") returns USD
                return [xau];
              },
            }),
            then: (resolve: (val: unknown) => void) =>
              resolve([
                { id: "ctyp_1", name: "Fiat", description: null },
                { id: "ctyp_3", name: "Commodity", description: null },
              ]),
          };
        },
      }),
      query: {
        boxes: {
          findMany: async () => [
            {
              id: "box_1",
              name: "Gold Box",
              description: null,
              metadata: null,
              count: 2,
              totalValue: 1.5,
              totalValueExtra: null,
              currencyId: "cur_100",
              baseCurrencyId: "cur_100",
              createdAt: now,
              updatedAt: now,
              currency: xau,
              baseCurrency: xau,
            },
            {
              id: "box_2",
              name: "USD Box",
              description: null,
              metadata: null,
              count: 3,
              totalValue: 1000, // 1000 USD = 0.5 XAU at $2000/XAU
              totalValueExtra: null,
              currencyId: "cur_279",
              baseCurrencyId: "cur_279",
              createdAt: now,
              updatedAt: now,
              currency: usd,
              baseCurrency: usd,
            },
          ],
        },
        users: {
          findFirst: async () => ({ preferredCurrencyId: "cur_279" }),
        },
      },
    } as any;

    const service = new StatsService(db);
    // Stub currencyRepo.findById for preferredCurrency lookup
    (service as any).currencyRepo = {
      findByCode: async () => xau,
      findById: async (id: string) => (id === "cur_279" ? usd : xau),
    };

    const stats = await service.getUserStats("user_1");

    expect(stats.totalBoxes).toBe(2);
    expect(stats.totalSadaqahs).toBe(5);
    expect(stats.uniqueCurrencies).toBe(2);
    expect(stats.totalValue).toBeCloseTo(2.0, 6);
    expect(stats.primaryCurrency?.code).toBe("XAU");
    expect(stats.convertedTotal?.currency.code).toBe("USD");
    expect(stats.convertedTotal?.value).toBeCloseTo(4000, 6);
    expect(stats.convertedTotal?.rate).toBe(2000);
  });

  test("preserves unconvertible box values in totalValueExtra", async () => {
    const now = new Date();
    const unknownCur = {
      id: "cur_999",
      code: "XYZ",
      name: "Unknown Coin",
      symbol: "XYZ",
      currencyTypeId: "ctyp_2",
      usdValue: null,
      lastRateUpdate: null,
    };

    const db = createStatsMockDb({
      boxes: [
        {
          id: "box_1",
          name: "Unknown Box",
          description: null,
          metadata: null,
          count: 1,
          totalValue: 42,
          totalValueExtra: null,
          currencyId: "cur_999",
          baseCurrencyId: "cur_999",
          createdAt: now,
          updatedAt: now,
          currency: unknownCur,
          baseCurrency: unknownCur,
        },
      ],
      sadaqahSummary: { totalSadaqahs: 1, uniqueCurrencies: 1 },
      currencies: [],
      currencyTypes: [],
    });

    const service = new StatsService(db);
    (service as any).currencyRepo = {
      findByCode: async () => null,
      findById: async () => null,
    };

    const stats = await service.getUserStats("user_1");

    expect(stats.totalValue).toBe(0);
    expect(stats.totalValueExtra?.cur_999).toEqual({
      total: 42,
      code: "XYZ",
      name: "Unknown Coin",
    });
  });
});
