/**
 * Box Repository
 *
 * Pure data access layer - no business logic.
 * Handles all database operations for boxes.
 * Uses Drizzle relations for N+1 query prevention.
 *
 * @module api/repositories/box
 */

import { eq, desc, count, and, sql } from "drizzle-orm";
import type { Database } from "../../db";
import { boxes, sadaqahs, collections } from "../../db/schema";
import type { Box, Currency, Collection, CollectionMetadata, TotalValueExtra } from "../schemas";
import { generateBoxId, generateCollectionId } from "../shared/id-generator";

// ============== Types ==============

export type { TotalValueExtra, TotalValueExtraEntry } from "../schemas";

export interface BoxRecord {
  id: string;
  name: string;
  description: string | null;
  metadata: unknown;
  count: number;
  totalValue: number;
  totalValueExtra: TotalValueExtra | null;
  currencyId: string | null;
  baseCurrencyId: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBoxData {
  name: string;
  description?: string;
  metadata?: Record<string, string>;
  userId: string;
  baseCurrencyId?: string;
}

export interface UpdateBoxData {
  name?: string;
  description?: string | null;
  metadata?: Record<string, string> | null;
  baseCurrencyId?: string;
  totalValueExtra?: TotalValueExtra | null;
}

export interface BoxWithRelations extends Box {
  currency?: Currency | null;
  baseCurrency?: Currency | null;
  totalValueExtra?: TotalValueExtra | null;
}

type BoxQueryResult = NonNullable<
  Awaited<
    ReturnType<Database["query"]["boxes"]["findFirst"]>
  >
> & {
  currency?: {
    id: string;
    code: string;
    name: string;
    symbol: string | null;
    currencyTypeId: string | null;
  } | null;
  baseCurrency?: {
    id: string;
    code: string;
    name: string;
    symbol: string | null;
    currencyTypeId: string | null;
    usdValue: number | null;
    lastRateUpdate: Date | null;
  } | null;
};

function mapBoxWithRelations(result: BoxQueryResult): BoxWithRelations {
  let parsedMetadata: Record<string, string> | undefined;
  if (result.metadata) {
    parsedMetadata =
      typeof result.metadata === "string"
        ? (JSON.parse(result.metadata) as Record<string, string>)
        : (result.metadata as Record<string, string>);
  }

  let parsedExtra = result.totalValueExtra as TotalValueExtra | null | undefined;
  if (typeof parsedExtra === "string") {
    parsedExtra = JSON.parse(parsedExtra) as TotalValueExtra;
  }

  const box: BoxWithRelations = {
    id: result.id,
    name: result.name,
    description: result.description || undefined,
    metadata: parsedMetadata,
    count: result.count,
    totalValue: result.totalValue,
    totalValueExtra: parsedExtra ?? undefined,
    currencyId: result.currencyId || undefined,
    baseCurrencyId: result.baseCurrencyId || undefined,
    createdAt: new Date(result.createdAt).toISOString(),
    updatedAt: new Date(result.updatedAt).toISOString(),
  };

  if (result.currency) {
    box.currency = {
      id: result.currency.id,
      code: result.currency.code,
      name: result.currency.name,
      symbol: result.currency.symbol || undefined,
      currencyTypeId: result.currency.currencyTypeId || undefined,
    };
  }

  if (result.baseCurrency) {
    box.baseCurrency = {
      id: result.baseCurrency.id,
      code: result.baseCurrency.code,
      name: result.baseCurrency.name,
      symbol: result.baseCurrency.symbol || undefined,
      currencyTypeId: result.baseCurrency.currencyTypeId || undefined,
      usdValue: result.baseCurrency.usdValue,
      lastRateUpdate: result.baseCurrency.lastRateUpdate
        ? new Date(result.baseCurrency.lastRateUpdate).toISOString()
        : null,
    };
  }

  return box;
}

// ============== Repository ==============

export class BoxRepository {
  constructor(private db: Database) {}

  async create(data: CreateBoxData): Promise<Box> {
    const timestamp = new Date();
    const id = generateBoxId();

    await this.db.insert(boxes).values({
      id,
      name: data.name,
      description: data.description || null,
      metadata: data.metadata ?? null,
      count: 0,
      totalValue: 0,
      currencyId: null,
      baseCurrencyId: data.baseCurrencyId || null,
      userId: data.userId,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    return {
      id,
      name: data.name,
      description: data.description,
      metadata: data.metadata,
      count: 0,
      totalValue: 0,
      totalValueExtra: undefined,
      baseCurrencyId: data.baseCurrencyId,
      createdAt: timestamp.toISOString(),
      updatedAt: timestamp.toISOString(),
    };
  }

  async findById(id: string, userId?: string): Promise<BoxRecord | null> {
    const query = userId
      ? this.db.select().from(boxes).where(and(eq(boxes.id, id), eq(boxes.userId, userId))).limit(1)
      : this.db.select().from(boxes).where(eq(boxes.id, id)).limit(1);

    const result = await query;
    return result[0] || null;
  }

  async findByIdWithRelations(id: string, userId?: string): Promise<BoxWithRelations | null> {
    const result = await this.db.query.boxes.findFirst({
      where: userId ? and(eq(boxes.id, id), eq(boxes.userId, userId)) : eq(boxes.id, id),
      with: {
        currency: true,
        baseCurrency: true,
      },
    });

    if (!result) return null;
    return mapBoxWithRelations(result as BoxQueryResult);
  }

  async findByUserIdWithRelations(userId: string): Promise<BoxWithRelations[]> {
    const results = await this.db.query.boxes.findMany({
      where: eq(boxes.userId, userId),
      orderBy: [desc(boxes.createdAt)],
      with: {
        currency: true,
        baseCurrency: true,
      },
    });

    return results.map((result) => mapBoxWithRelations(result as BoxQueryResult));
  }

  async findByUserId(userId: string): Promise<BoxRecord[]> {
    return this.db
      .select()
      .from(boxes)
      .where(eq(boxes.userId, userId))
      .orderBy(desc(boxes.createdAt));
  }

  async countByUserId(userId: string): Promise<number> {
    const result = await this.db
      .select({ count: count() })
      .from(boxes)
      .where(eq(boxes.userId, userId));
    return result[0]?.count ?? 0;
  }

  async update(id: string, data: UpdateBoxData): Promise<BoxRecord | null> {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };

    if (data.name !== undefined) {
      updateData.name = data.name;
    }
    if (data.description !== undefined) {
      updateData.description = data.description || null;
    }
    if (data.metadata !== undefined) {
      updateData.metadata = data.metadata ?? null;
    }
    if (data.baseCurrencyId !== undefined) {
      updateData.baseCurrencyId = data.baseCurrencyId || null;
    }
    if (data.totalValueExtra !== undefined) {
      updateData.totalValueExtra = data.totalValueExtra ?? null;
    }

    await this.db.update(boxes).set(updateData).where(eq(boxes.id, id));
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    await this.db.delete(boxes).where(eq(boxes.id, id));
    return true;
  }

  async updateCounters(
    id: string,
    countDelta: number,
    valueDelta: number,
    currencyId?: string
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      count: sql`${boxes.count} + ${countDelta}`,
      totalValue: sql`${boxes.totalValue} + ${valueDelta}`,
      updatedAt: new Date(),
    };

    if (currencyId !== undefined) {
      updateData.currencyId = currencyId;
    }

    await this.db.update(boxes).set(updateData).where(eq(boxes.id, id));
  }

  buildResetCountersQuery(id: string) {
    return this.db
      .update(boxes)
      .set({
        count: 0,
        totalValue: 0,
        totalValueExtra: null,
        currencyId: null,
        updatedAt: new Date(),
      })
      .where(eq(boxes.id, id));
  }

  async resetCounters(id: string): Promise<void> {
    await this.buildResetCountersQuery(id);
  }

  buildCreateCollectionQuery(
    boxId: string,
    userId: string,
    totalValue: number,
    totalValueExtra: TotalValueExtra | null,
    currencyId: string,
    metadata?: CollectionMetadata
  ) {
    const timestamp = new Date();
    const id = generateCollectionId();

    const query = this.db.insert(collections).values({
      id,
      boxId,
      userId,
      emptiedAt: timestamp,
      totalValue,
      totalValueExtra,
      metadata,
      currencyId,
    });

    return { id, emptiedAt: timestamp.toISOString(), query };
  }

  async createCollection(
    boxId: string,
    userId: string,
    totalValue: number,
    totalValueExtra: TotalValueExtra | null,
    currencyId: string,
    metadata?: CollectionMetadata
  ): Promise<{ id: string; emptiedAt: string }> {
    const { id, emptiedAt, query } = this.buildCreateCollectionQuery(
      boxId,
      userId,
      totalValue,
      totalValueExtra,
      currencyId,
      metadata
    );
    await query;
    return { id, emptiedAt };
  }

  async getCollectionsWithRelations(
    boxId: string,
    options?: { page?: number; limit?: number }
  ): Promise<{ collections: (Collection & { currency?: Currency })[]; total: number }> {
    const page = options?.page || 1;
    const limit = Math.min(options?.limit || 20, 100);
    const offset = (page - 1) * limit;

    const [results, totalResult] = await Promise.all([
      this.db.query.collections.findMany({
        where: eq(collections.boxId, boxId),
        orderBy: [desc(collections.emptiedAt)],
        limit,
        offset,
        with: {
          currency: true,
        },
      }),
      this.db
        .select({ count: count() })
        .from(collections)
        .where(eq(collections.boxId, boxId)),
    ]);

    return {
      collections: results.map((c) => ({
        id: c.id,
        boxId: c.boxId,
        emptiedAt: new Date(c.emptiedAt).toISOString(),
        totalValue: c.totalValue,
        totalValueExtra: c.totalValueExtra,
        metadata: c.metadata,
        currencyId: c.currencyId,
        currency: c.currency
          ? {
              id: c.currency.id,
              code: c.currency.code,
              name: c.currency.name,
              symbol: c.currency.symbol || undefined,
              currencyTypeId: c.currency.currencyTypeId || undefined,
            }
          : undefined,
      })),
      total: totalResult[0]?.count ?? 0,
    };
  }

  async getBoxStats(id: string): Promise<{
    firstSadaqahAt: string | null;
    lastSadaqahAt: string | null;
    totalSadaqahs: number;
  } | null> {
    const box = await this.findById(id);
    if (!box) return null;

    const [agg] = await this.db
      .select({
        firstAt: sql<number | null>`MIN(${sadaqahs.createdAt})`,
        lastAt: sql<number | null>`MAX(${sadaqahs.createdAt})`,
        total: count(),
      })
      .from(sadaqahs)
      .where(eq(sadaqahs.boxId, id));

    if (!agg || agg.total === 0) {
      return { firstSadaqahAt: null, lastSadaqahAt: null, totalSadaqahs: 0 };
    }

    const toIso = (val: number | Date | null) => {
      if (val === null) return null;
      if (val instanceof Date) return val.toISOString();
      // Drizzle sqlite integer timestamp stores seconds
      const ms = val < 10_000_000_000 ? val * 1000 : val;
      return new Date(ms).toISOString();
    };

    return {
      firstSadaqahAt: toIso(agg.firstAt),
      lastSadaqahAt: toIso(agg.lastAt),
      totalSadaqahs: agg.total,
    };
  }

  async countRelatedRecords(id: string): Promise<{ sadaqahs: number; collections: number }> {
    const [sadaqahCount, collectionCount] = await Promise.all([
      this.db
        .select({ count: count() })
        .from(sadaqahs)
        .where(eq(sadaqahs.boxId, id))
        .then((r) => r[0]?.count ?? 0),
      this.db
        .select({ count: count() })
        .from(collections)
        .where(eq(collections.boxId, id))
        .then((r) => r[0]?.count ?? 0),
    ]);

    return { sadaqahs: sadaqahCount, collections: collectionCount };
  }
}
