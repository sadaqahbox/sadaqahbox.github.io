/**
 * Shared Zod Schemas & Domain Types
 *
 * Pure Zod definitions (no OpenAPI/server framework imports) so both backend
 * and frontend share a single canonical source of truth without bundling
 * server-only dependencies into the browser.
 */

import { z } from "zod";
import {
  MAX_BOX_NAME_LENGTH,
  MAX_CURRENCY_CODE_LENGTH,
  MAX_CURRENCY_NAME_LENGTH,
  MAX_SADAQAH_AMOUNT,
} from "./constants";

// ============== Helper Schemas ==============

export const IsoDateSchema = z.string().datetime();

export const MetadataSchema = z.record(z.string(), z.string()).optional();

export const TotalValueExtraEntrySchema = z.object({
  total: z.number().nonnegative(),
  code: z.string(),
  name: z.string(),
});

export type TotalValueExtraEntry = z.infer<typeof TotalValueExtraEntrySchema>;

export const TotalValueExtraSchema = z.record(z.string(), TotalValueExtraEntrySchema);

export type TotalValueExtra = z.infer<typeof TotalValueExtraSchema>;

// ============== Currency Type ==============

export const CurrencyTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
});

export type CurrencyType = z.infer<typeof CurrencyTypeSchema>;

export const CreateCurrencyTypeSchema = z.object({
  name: z.string().min(1).max(50),
  description: z.string().optional(),
});

export type CreateCurrencyTypeInput = z.infer<typeof CreateCurrencyTypeSchema>;

// ============== Currency ==============

export const CurrencySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  symbol: z.string().optional(),
  currencyTypeId: z.string().optional(),
  currencyType: CurrencyTypeSchema.optional(),
  usdValue: z.number().nullable().optional(),
  lastRateUpdate: IsoDateSchema.nullable().optional(),
});

export type Currency = z.infer<typeof CurrencySchema>;

export const CreateCurrencySchema = z.object({
  code: z.string().min(1).max(MAX_CURRENCY_CODE_LENGTH),
  name: z.string().min(1).max(MAX_CURRENCY_NAME_LENGTH),
  symbol: z.string().optional(),
  currencyTypeId: z.string().optional(),
  usdValue: z.number().optional(),
});

export type CreateCurrencyInput = z.infer<typeof CreateCurrencySchema>;

// ============== Box ==============

export const BoxSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  metadata: MetadataSchema,
  count: z.number().int().nonnegative(),
  totalValue: z.number().nonnegative(),
  totalValueExtra: TotalValueExtraSchema.nullable().optional(),
  currencyId: z.string().nullable().optional(),
  currency: CurrencySchema.nullable().optional(),
  baseCurrencyId: z.string().optional(),
  baseCurrency: CurrencySchema.nullable().optional(),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});

export type Box = z.infer<typeof BoxSchema>;

export const CreateBoxSchema = z.object({
  name: z.string().min(1).max(MAX_BOX_NAME_LENGTH),
  description: z.string().optional(),
  metadata: MetadataSchema,
  baseCurrencyId: z.string().optional(),
});

export type CreateBoxInput = z.infer<typeof CreateBoxSchema>;

export const UpdateBoxSchema = z.object({
  name: z.string().min(1).max(MAX_BOX_NAME_LENGTH).optional(),
  description: z.string().optional(),
  metadata: MetadataSchema,
  baseCurrencyId: z.string().optional(),
});

export type UpdateBoxInput = z.infer<typeof UpdateBoxSchema>;

// ============== Sadaqah ==============

export const SadaqahSchema = z.object({
  id: z.string(),
  boxId: z.string(),
  value: z.number().nonnegative(),
  currencyId: z.string(),
  currency: CurrencySchema.optional(),
  userId: z.string().optional(),
  createdAt: IsoDateSchema,
});

export type Sadaqah = z.infer<typeof SadaqahSchema>;

export const AddSadaqahSchema = z.object({
  amount: z.number().int().positive().max(MAX_SADAQAH_AMOUNT).optional(),
  value: z.number().positive().optional(),
  currencyId: z.string().optional(),
  metadata: MetadataSchema,
});

export type AddSadaqahInput = z.infer<typeof AddSadaqahSchema>;

// ============== Collection ==============

export const CollectionConversionSchema = z.object({
  currencyId: z.string(),
  code: z.string(),
  name: z.string(),
  symbol: z.string().nullable().optional(),
  value: z.number(),
  rate: z.number(),
});

export type CollectionConversion = z.infer<typeof CollectionConversionSchema>;

export const CollectionMetadataSchema = z.object({
  conversions: z.array(CollectionConversionSchema).optional(),
  preferredCurrencyId: z.string().optional(),
  preferredCurrencyCode: z.string().optional(),
});

export type CollectionMetadata = z.infer<typeof CollectionMetadataSchema>;

export const CollectionSchema = z.object({
  id: z.string(),
  boxId: z.string(),
  emptiedAt: IsoDateSchema,
  totalValue: z.number().nonnegative(),
  totalValueExtra: TotalValueExtraSchema.nullable().optional(),
  metadata: CollectionMetadataSchema.nullable().optional(),
  currencyId: z.string(),
  currency: CurrencySchema.optional(),
});

export type Collection = z.infer<typeof CollectionSchema>;

// ============== Stats & Summary ==============

export const BoxStatsSchema = z.object({
  firstSadaqahAt: z.string().nullable(),
  lastSadaqahAt: z.string().nullable(),
  totalSadaqahs: z.number().int().nonnegative(),
});

export type BoxStats = z.infer<typeof BoxStatsSchema>;

export const BoxSummarySchema = z.object({
  totalBoxes: z.number().int().nonnegative(),
  totalCoins: z.number().int().nonnegative(),
  totalValue: z.number().nonnegative(),
});

export type BoxSummary = z.infer<typeof BoxSummarySchema>;

export const PrimaryCurrencySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  symbol: z.string().optional(),
  currencyTypeId: z.string().optional(),
  currencyTypeName: z.string().optional(),
  usdValue: z.number().nullable().optional(),
});

export type PrimaryCurrency = z.infer<typeof PrimaryCurrencySchema>;

export const ConvertedTotalSchema = z.object({
  value: z.number().nonnegative(),
  currency: PrimaryCurrencySchema,
  rate: z.number().positive(),
});

export type ConvertedTotal = z.infer<typeof ConvertedTotalSchema>;

export const StatsSchema = z.object({
  totalBoxes: z.number().int().nonnegative(),
  totalSadaqahs: z.number().int().nonnegative(),
  totalValue: z.number().nonnegative(),
  totalValueExtra: TotalValueExtraSchema.nullable().optional(),
  uniqueCurrencies: z.number().int().nonnegative(),
  primaryCurrency: PrimaryCurrencySchema.nullable(),
  convertedTotal: ConvertedTotalSchema.nullable().optional(),
});

export type Stats = z.infer<typeof StatsSchema>;

// ============== Result & Pagination Schemas ==============

export const CollectionResultSchema = z.object({
  box: BoxSchema,
  collection: CollectionSchema,
});

export type CollectionResult = z.infer<typeof CollectionResultSchema>;

export const DeleteBoxResultSchema = z.object({
  deleted: z.boolean(),
  sadaqahsDeleted: z.number().int().nonnegative(),
  collectionsDeleted: z.number().int().nonnegative(),
});

export type DeleteBoxResult = z.infer<typeof DeleteBoxResultSchema>;

export const CreateSadaqahResultSchema = z.object({
  sadaqah: SadaqahSchema,
  updatedBox: BoxSchema,
});

export type CreateSadaqahResult = z.infer<typeof CreateSadaqahResultSchema>;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export const PaginationInfoSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export type PaginationInfo = z.infer<typeof PaginationInfoSchema>;

export function createPaginatedResponse<T extends z.ZodTypeAny>(
  itemSchema: T,
  itemsKey: string = "items"
) {
  return z.object({
    success: z.boolean(),
    [itemsKey]: z.array(itemSchema),
    total: z.number().int().nonnegative(),
  });
}

// ============== API Response Schemas ==============

export const SuccessResponseSchema = z.object({
  success: z.boolean(),
});

export const BoxesResponseSchema = z.object({
  success: z.boolean(),
  boxes: BoxSchema.array(),
  summary: BoxSummarySchema.optional(),
});

export const BoxResponseSchema = z.object({
  success: z.boolean(),
  box: BoxSchema,
});

export const GetBoxResponseSchema = z.object({
  success: z.boolean(),
  box: BoxSchema,
  stats: BoxStatsSchema.nullable(),
});

export const EmptyBoxResponseSchema = z.object({
  success: z.boolean(),
  box: BoxSchema,
  collection: CollectionSchema,
});

export const DeleteBoxResponseSchema = z.object({
  success: z.boolean(),
  deleted: z.boolean(),
  sadaqahsDeleted: z.number().int().nonnegative(),
  collectionsDeleted: z.number().int().nonnegative(),
});

export const ListCollectionsResponseSchema = createPaginatedResponse(CollectionSchema, "collections");

export const ListSadaqahsResponseSchema = createPaginatedResponse(SadaqahSchema, "sadaqahs");

export const CurrenciesResponseSchema = z.object({
  success: z.boolean(),
  currencies: CurrencySchema.array(),
});

export const CurrencyTypesResponseSchema = z.object({
  success: z.boolean(),
  currencyTypes: CurrencyTypeSchema.array(),
});

export const StatsResponseSchema = z.object({
  success: z.boolean(),
  stats: StatsSchema,
});

export const AddSadaqahResponseSchema = z.object({
  success: z.boolean(),
  sadaqahs: SadaqahSchema.array(),
  box: BoxSchema,
  message: z.string(),
});

export const DeleteSadaqahResponseSchema = z.object({
  success: z.boolean(),
  deleted: z.boolean(),
  updatedBox: BoxSchema.optional(),
});

export const HealthResponseSchema = z.object({
  success: z.boolean(),
  status: z.enum(["healthy", "degraded", "unhealthy"]),
  timestamp: z.string().datetime(),
  version: z.string(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
