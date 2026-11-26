/**
 * Box Service
 *
 * Business logic layer for box operations.
 * Uses Repository pattern for data access and implements proper error handling.
 *
 * @module api/services/box-service
 */

import { eq } from "drizzle-orm";
import { BaseService, createServiceFactory } from "./base-service";
import {
  BoxRepository,
  SadaqahRepository,
  CurrencyRepository,
} from "../repositories";
import type { Box, BoxStats, BoxSummary, Collection } from "../schemas";
import {
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  DEFAULT_BASE_CURRENCY_CODE,
  MAX_BOXES_PER_USER,
} from "../config/constants";
import { sanitizeString } from "../shared/validators";
import { dbBatch } from "../shared/transaction";
import { BoxNotFoundError, BoxValidationError, BoxLimitError } from "../errors";

// ============== Types ==============

export interface CreateBoxInput {
  name: string;
  description?: string;
  metadata?: Record<string, string>;
  userId: string;
  baseCurrencyId?: string;
}

export interface UpdateBoxInput {
  name?: string;
  description?: string;
  metadata?: Record<string, string> | null;
  baseCurrencyId?: string;
}

export interface ListBoxesOptions {
  sortBy?: "name" | "createdAt" | "count" | "totalValue";
  sortOrder?: "asc" | "desc";
}

export interface ListCollectionsOptions {
  page?: number;
  limit?: number;
}

// ============== Service ==============

export class BoxService extends BaseService {
  private readonly boxRepo = new BoxRepository(this.db);
  private readonly sadaqahRepo = new SadaqahRepository(this.db);
  private readonly currencyRepo = new CurrencyRepository(this.db);

  /**
   * Create a new box with validation
   */
  async createBox(input: CreateBoxInput): Promise<Box> {
    const name = sanitizeString(input.name);
    if (!name) {
      throw new BoxValidationError("Box name is required");
    }

    const userBoxCount = await this.boxRepo.countByUserId(input.userId);
    if (userBoxCount >= MAX_BOXES_PER_USER) {
      throw new BoxLimitError(MAX_BOXES_PER_USER);
    }

    let baseCurrencyId = input.baseCurrencyId;
    if (!baseCurrencyId) {
      const defaultCurrency = await this.currencyRepo.findByCode(DEFAULT_BASE_CURRENCY_CODE);
      if (defaultCurrency) {
        baseCurrencyId = defaultCurrency.id;
      }
    }

    const box = await this.boxRepo.create({
      name,
      description: input.description,
      metadata: input.metadata,
      userId: input.userId,
      baseCurrencyId,
    });

    const boxWithRelations = await this.boxRepo.findByIdWithRelations(box.id, input.userId);
    if (!boxWithRelations) {
      throw new BoxNotFoundError(box.id);
    }

    return boxWithRelations;
  }

  /**
   * Get a box by ID with optional user ownership check
   */
  async getBox(boxId: string, userId?: string): Promise<Box | null> {
    return this.boxRepo.findByIdWithRelations(boxId, userId);
  }

  /**
   * List all boxes for a user with summary stats (totalValue normalized to XAU when possible)
   */
  async listBoxes(
    userId: string,
    options: ListBoxesOptions = {}
  ): Promise<{ boxes: Box[]; summary: BoxSummary }> {
    const { sortBy = "createdAt", sortOrder = "desc" } = options;

    const boxes = await this.boxRepo.findByUserIdWithRelations(userId);

    if (boxes.length === 0) {
      return {
        boxes: [],
        summary: { totalBoxes: 0, totalCoins: 0, totalValue: 0 },
      };
    }

    boxes.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "count":
          comparison = a.count - b.count;
          break;
        case "totalValue":
          comparison = a.totalValue - b.totalValue;
          break;
        default:
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return sortOrder === "desc" ? -comparison : comparison;
    });

    const xauCurrency = await this.currencyRepo.findByCode(DEFAULT_BASE_CURRENCY_CODE);
    const totalValue = boxes.reduce((sum, b) => {
      if (!b.baseCurrency || b.baseCurrency.code === DEFAULT_BASE_CURRENCY_CODE) {
        return sum + b.totalValue;
      }
      if (b.baseCurrency.usdValue && xauCurrency?.usdValue) {
        return sum + b.totalValue * (b.baseCurrency.usdValue / xauCurrency.usdValue);
      }
      return sum + b.totalValue;
    }, 0);

    const summary: BoxSummary = {
      totalBoxes: boxes.length,
      totalCoins: boxes.reduce((sum, b) => sum + b.count, 0),
      totalValue,
    };

    return { boxes, summary };
  }

  /**
   * Update a box with validation
   */
  async updateBox(
    boxId: string,
    input: UpdateBoxInput,
    userId?: string
  ): Promise<Box | null> {
    const existing = await this.boxRepo.findById(boxId, userId);
    if (!existing) return null;

    const updateData: {
      name?: string;
      description?: string | null;
      metadata?: Record<string, string> | null;
      baseCurrencyId?: string;
    } = {};

    if (input.name !== undefined) {
      const name = sanitizeString(input.name);
      if (!name) {
        throw new BoxValidationError("Box name cannot be empty");
      }
      updateData.name = name;
    }
    if (input.description !== undefined) {
      updateData.description = input.description || null;
    }
    if (input.metadata !== undefined) {
      updateData.metadata = input.metadata;
    }

    if (input.baseCurrencyId !== undefined) {
      const sadaqahCount = await this.sadaqahRepo.countByBoxId(boxId);
      if (sadaqahCount > 0) {
        throw new BoxValidationError(
          "Cannot change base currency after sadaqahs have been added to the box"
        );
      }
      updateData.baseCurrencyId = input.baseCurrencyId;
    }

    const updated = await this.boxRepo.update(boxId, updateData);
    if (!updated) return null;

    return this.getBox(boxId, userId);
  }

  /**
   * Delete a box and return deletion stats
   */
  async deleteBox(
    boxId: string,
    userId?: string
  ): Promise<{
    deleted: boolean;
    sadaqahsDeleted: number;
    collectionsDeleted: number;
  }> {
    if (userId) {
      const box = await this.boxRepo.findById(boxId, userId);
      if (!box) {
        return { deleted: false, sadaqahsDeleted: 0, collectionsDeleted: 0 };
      }
    }

    const counts = await this.boxRepo.countRelatedRecords(boxId);
    await this.boxRepo.delete(boxId);

    return {
      deleted: true,
      sadaqahsDeleted: counts.sadaqahs,
      collectionsDeleted: counts.collections,
    };
  }

  /**
   * Get statistics for a box
   */
  async getBoxStats(boxId: string): Promise<BoxStats | null> {
    return this.boxRepo.getBoxStats(boxId);
  }

  /**
   * Empty a box atomically (create a collection, delete sadaqahs, reset box counters)
   */
  async emptyBox(
    boxId: string,
    userId: string
  ): Promise<{ box: Box; collection: Collection } | null> {
    const record = await this.boxRepo.findById(boxId, userId);
    if (!record) return null;

    let currencyId = record.baseCurrencyId || record.currencyId || null;
    if (!currencyId) {
      const defaultCurrency = await this.currencyRepo.findByCode(DEFAULT_BASE_CURRENCY_CODE);
      currencyId = defaultCurrency?.id ?? "cur_100";
    }

    const user = await this.db.query.users.findFirst({
      where: (users) => eq(users.id, userId),
      columns: { preferredCurrencyId: true },
    });
    const preferredCurrencyId = user?.preferredCurrencyId;

    const [boxCurrency, preferredCurrency] = await Promise.all([
      this.currencyRepo.findById(currencyId),
      preferredCurrencyId ? this.currencyRepo.findById(preferredCurrencyId) : Promise.resolve(null),
    ]);

    const conversions: Array<{
      currencyId: string;
      code: string;
      name: string;
      symbol?: string | null;
      value: number;
      rate: number;
    }> = [];

    if (
      boxCurrency?.usdValue &&
      preferredCurrency?.usdValue &&
      preferredCurrency.id !== currencyId
    ) {
      const rate = boxCurrency.usdValue / preferredCurrency.usdValue;
      conversions.push({
        currencyId: preferredCurrency.id,
        code: preferredCurrency.code,
        name: preferredCurrency.name,
        symbol: preferredCurrency.symbol,
        value: record.totalValue * rate,
        rate,
      });
    }

    const metadata = {
      conversions,
      ...(preferredCurrency
        ? {
            preferredCurrencyId: preferredCurrency.id,
            preferredCurrencyCode: preferredCurrency.code,
          }
        : {}),
    };

    const collectionQuery = this.boxRepo.buildCreateCollectionQuery(
      boxId,
      userId,
      record.totalValue,
      record.totalValueExtra,
      currencyId,
      metadata
    );

    await dbBatch(this.db, async (b) => {
      b.add(collectionQuery.query);
      b.add(this.sadaqahRepo.buildDeleteByBoxIdQuery(boxId));
      b.add(this.boxRepo.buildResetCountersQuery(boxId));
    });

    const updatedBox = await this.getBox(boxId, userId);
    if (!updatedBox) return null;

    return {
      box: updatedBox,
      collection: {
        id: collectionQuery.id,
        boxId,
        emptiedAt: collectionQuery.emptiedAt,
        totalValue: record.totalValue,
        totalValueExtra: record.totalValueExtra ?? undefined,
        metadata,
        currencyId,
        currency: boxCurrency
          ? {
              id: boxCurrency.id,
              code: boxCurrency.code,
              name: boxCurrency.name,
              symbol: boxCurrency.symbol || undefined,
              currencyTypeId: boxCurrency.currencyTypeId || undefined,
            }
          : undefined,
      },
    };
  }

  /**
   * List collections for a box with currency relations
   */
  async listCollections(
    boxId: string,
    options: ListCollectionsOptions = {}
  ): Promise<{ collections: Collection[]; total: number }> {
    const { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = options;
    return this.boxRepo.getCollectionsWithRelations(boxId, { page, limit });
  }
}

export const getBoxService = createServiceFactory(BoxService);
