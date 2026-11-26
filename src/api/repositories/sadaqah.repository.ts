/**
 * Sadaqah Repository
 *
 * Pure data access layer - no business logic.
 * Handles all database operations for sadaqahs.
 *
 * @module api/repositories/sadaqah
 */

import { eq, desc, count, and, gte, lte, sql, inArray } from "drizzle-orm";
import type { Database } from "../../db";
import { sadaqahs, currencies } from "../../db/schema";
import type { Sadaqah, Currency } from "../schemas";
import { generateSadaqahId } from "../shared/id-generator";

// ============== Types ==============

export interface SadaqahRecord {
  id: string;
  boxId: string;
  value: number;
  currencyId: string;
  userId: string;
  createdAt: Date;
}

export interface CreateSadaqahData {
  boxId: string;
  value: number;
  currencyId: string;
  userId: string;
}

export interface SadaqahWithRelations extends Sadaqah {
  currency?: Currency;
}

type SadaqahQueryRow = {
  id: string;
  boxId: string;
  value: number;
  currencyId: string;
  userId: string;
  createdAt: Date;
  currency?: {
    id: string;
    code: string;
    name: string;
    symbol: string | null;
    currencyTypeId: string | null;
  } | null;
};

function mapSadaqahWithRelations(row: SadaqahQueryRow): SadaqahWithRelations {
  const sadaqah: SadaqahWithRelations = {
    id: row.id,
    boxId: row.boxId,
    value: row.value,
    currencyId: row.currencyId,
    userId: row.userId,
    createdAt: new Date(row.createdAt).toISOString(),
  };

  if (row.currency) {
    sadaqah.currency = {
      id: row.currency.id,
      code: row.currency.code,
      name: row.currency.name,
      symbol: row.currency.symbol || undefined,
      currencyTypeId: row.currency.currencyTypeId || undefined,
    };
  }

  return sadaqah;
}

// ============== Repository ==============

export class SadaqahRepository {
  constructor(private db: Database) {}

  async create(data: CreateSadaqahData): Promise<Sadaqah> {
    const timestamp = new Date();
    const id = generateSadaqahId();

    await this.db.insert(sadaqahs).values({
      id,
      boxId: data.boxId,
      value: data.value,
      currencyId: data.currencyId,
      userId: data.userId,
      createdAt: timestamp,
    });

    return {
      id,
      boxId: data.boxId,
      value: data.value,
      currencyId: data.currencyId,
      userId: data.userId,
      createdAt: timestamp.toISOString(),
    };
  }

  async findById(id: string): Promise<SadaqahRecord | null> {
    const result = await this.db
      .select()
      .from(sadaqahs)
      .where(eq(sadaqahs.id, id))
      .limit(1);
    return result[0] || null;
  }

  async findByIdWithRelations(id: string): Promise<SadaqahWithRelations | null> {
    const result = await this.db.query.sadaqahs.findFirst({
      where: eq(sadaqahs.id, id),
      with: {
        currency: true,
      },
    });

    if (!result) return null;
    return mapSadaqahWithRelations(result as SadaqahQueryRow);
  }

  async findByBoxIdWithRelations(
    boxId: string,
    options?: { page?: number; limit?: number; from?: string; to?: string }
  ): Promise<{ sadaqahs: SadaqahWithRelations[]; total: number }> {
    const page = options?.page || 1;
    const limit = Math.min(options?.limit || 50, 100);
    const from = options?.from;
    const to = options?.to;

    const conditions: ReturnType<typeof eq>[] = [eq(sadaqahs.boxId, boxId)];
    if (from) conditions.push(gte(sadaqahs.createdAt, new Date(from)));
    if (to) conditions.push(lte(sadaqahs.createdAt, new Date(to)));
    const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

    const [results, totalResult] = await Promise.all([
      this.db.query.sadaqahs.findMany({
        where: whereClause,
        orderBy: [desc(sadaqahs.createdAt)],
        limit,
        offset: (page - 1) * limit,
        with: {
          currency: true,
        },
      }),
      this.db
        .select({ count: count() })
        .from(sadaqahs)
        .where(whereClause),
    ]);

    return {
      sadaqahs: results.map((s) => mapSadaqahWithRelations(s as SadaqahQueryRow)),
      total: totalResult[0]?.count ?? 0,
    };
  }

  buildDeleteByBoxIdQuery(boxId: string) {
    return this.db.delete(sadaqahs).where(eq(sadaqahs.boxId, boxId));
  }

  async deleteByBoxId(boxId: string): Promise<void> {
    await this.buildDeleteByBoxIdQuery(boxId);
  }

  async delete(id: string): Promise<boolean> {
    await this.db.delete(sadaqahs).where(eq(sadaqahs.id, id));
    return true;
  }

  async countByBoxId(boxId: string): Promise<number> {
    const result = await this.db
      .select({ count: count() })
      .from(sadaqahs)
      .where(eq(sadaqahs.boxId, boxId));
    return result[0]?.count ?? 0;
  }

  async getUserSummaryStats(userId: string): Promise<{
    totalSadaqahs: number;
    uniqueCurrencies: number;
  }> {
    const [result] = await this.db
      .select({
        totalSadaqahs: count(),
        uniqueCurrencies: sql<number>`COUNT(DISTINCT ${sadaqahs.currencyId})`,
      })
      .from(sadaqahs)
      .where(eq(sadaqahs.userId, userId));

    return {
      totalSadaqahs: Number(result?.totalSadaqahs ?? 0),
      uniqueCurrencies: Number(result?.uniqueCurrencies ?? 0),
    };
  }

  async getCurrenciesForSadaqahs(sadaqahIds: string[]): Promise<Map<string, Currency>> {
    if (sadaqahIds.length === 0) return new Map();

    const sadaqahList = await this.db
      .select({ id: sadaqahs.id, currencyId: sadaqahs.currencyId })
      .from(sadaqahs)
      .where(inArray(sadaqahs.id, sadaqahIds));

    const currencyIds = [...new Set(sadaqahList.map((s) => s.currencyId))];
    if (currencyIds.length === 0) return new Map();

    const currencyList = await this.db
      .select()
      .from(currencies)
      .where(inArray(currencies.id, currencyIds));

    const currencyMap = new Map<string, Currency>();
    for (const c of currencyList) {
      currencyMap.set(c.id, {
        id: c.id,
        code: c.code,
        name: c.name,
        symbol: c.symbol || undefined,
        currencyTypeId: c.currencyTypeId || undefined,
      });
    }

    const result = new Map<string, Currency>();
    for (const s of sadaqahList) {
      const currency = currencyMap.get(s.currencyId);
      if (currency) {
        result.set(s.id, currency);
      }
    }

    return result;
  }
}
