/**
 * API Schema Definitions
 *
 * Re-exports canonical pure-Zod schemas from @/shared/schemas and attaches
 * OpenAPI helpers where needed for server routes.
 *
 * @module api/schemas
 */

export {
  IsoDateSchema,
  MetadataSchema,
  TotalValueExtraEntrySchema,
  TotalValueExtraSchema,
  CurrencyTypeSchema,
  CreateCurrencyTypeSchema,
  CurrencySchema,
  CreateCurrencySchema,
  BoxSchema,
  CreateBoxSchema,
  UpdateBoxSchema,
  SadaqahSchema,
  AddSadaqahSchema,
  CollectionConversionSchema,
  CollectionMetadataSchema,
  CollectionSchema,
  BoxStatsSchema,
  BoxSummarySchema,
  PrimaryCurrencySchema,
  ConvertedTotalSchema,
  StatsSchema,
  CollectionResultSchema,
  DeleteBoxResultSchema,
  CreateSadaqahResultSchema,
  PaginationQuerySchema,
  PaginationInfoSchema,
  createPaginatedResponse,
  SuccessResponseSchema,
  BoxesResponseSchema,
  BoxResponseSchema,
  GetBoxResponseSchema,
  EmptyBoxResponseSchema,
  DeleteBoxResponseSchema,
  ListCollectionsResponseSchema,
  ListSadaqahsResponseSchema,
  CurrenciesResponseSchema,
  CurrencyTypesResponseSchema,
  StatsResponseSchema,
  AddSadaqahResponseSchema,
  DeleteSadaqahResponseSchema,
  HealthResponseSchema,
  type TotalValueExtraEntry,
  type TotalValueExtra,
  type CurrencyType,
  type CreateCurrencyTypeInput,
  type Currency,
  type CreateCurrencyInput,
  type Box,
  type CreateBoxInput,
  type UpdateBoxInput,
  type Sadaqah,
  type AddSadaqahInput,
  type CollectionConversion,
  type CollectionMetadata,
  type Collection,
  type BoxStats,
  type BoxSummary,
  type PrimaryCurrency,
  type ConvertedTotal,
  type Stats,
  type CollectionResult,
  type DeleteBoxResult,
  type CreateSadaqahResult,
  type PaginationQuery,
  type PaginationInfo,
  type HealthResponse,
} from "../../shared/schemas";

import {
  CurrencyTypeSchema,
  CurrencySchema,
  BoxSchema,
  SadaqahSchema,
  CollectionSchema,
} from "../../shared/schemas";

// Backward-compatible aliases
export {
  CurrencyTypeSchema as CurrencyTypeDtoSchema,
  CurrencySchema as CurrencyDtoSchema,
  BoxSchema as BoxDtoSchema,
  SadaqahSchema as SadaqahDtoSchema,
  CollectionSchema as CollectionDtoSchema,
};
