/**
 * Client-side API schemas and types
 *
 * Re-exports canonical pure-Zod schemas from @/shared/schemas.
 */

export {
  IsoDateSchema,
  CurrencyTypeSchema,
  CurrencySchema,
  BoxSchema,
  SadaqahSchema,
  CollectionSchema,
  StatsSchema,
  PrimaryCurrencySchema,
  ConvertedTotalSchema,
  TotalValueExtraEntrySchema,
  TotalValueExtraSchema,
  CreateBoxSchema as CreateBoxBodySchema,
  AddSadaqahSchema as AddSadaqahBodySchema,
  SuccessResponseSchema,
  BoxesResponseSchema,
  BoxResponseSchema,
  CurrenciesResponseSchema,
  CurrencyTypesResponseSchema,
  ListSadaqahsResponseSchema,
  ListCollectionsResponseSchema,
  StatsResponseSchema,
  EmptyBoxResponseSchema,
  DeleteBoxResponseSchema,
  DeleteSadaqahResponseSchema,
  AddSadaqahResponseSchema,
  type CurrencyType,
  type Currency,
  type Box,
  type Sadaqah,
  type Collection,
  type Stats,
  type PrimaryCurrency,
  type ConvertedTotal,
  type TotalValueExtraEntry,
  type TotalValueExtra,
  type CreateBoxInput as CreateBoxBody,
  type AddSadaqahInput as AddSadaqahBody,
} from "../../shared/schemas";

import { z } from "zod";
import { SadaqahSchema, CollectionSchema } from "../../shared/schemas";

export const SadaqahsResponseSchema = z.object({
  success: z.boolean(),
  sadaqahs: SadaqahSchema.array(),
  total: z.number().int().nonnegative().optional(),
});

export const CollectionsResponseSchema = z.object({
  success: z.boolean(),
  collections: CollectionSchema.array(),
  total: z.number().int().nonnegative().optional(),
});
