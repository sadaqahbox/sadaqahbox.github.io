/**
 * Frontend Types
 *
 * Re-exported from shared schemas for a single source of truth.
 */

export type {
  CurrencyType,
  Currency,
  Box,
  Sadaqah,
  Collection,
  CollectionConversion,
  CollectionMetadata,
  BoxStats,
  BoxSummary,
  Stats,
  PrimaryCurrency,
  ConvertedTotal,
  TotalValueExtraEntry,
  TotalValueExtra,
  CollectionResult,
  DeleteBoxResult,
  CreateSadaqahResult,
  PaginationQuery,
  PaginationInfo,
  CreateCurrencyTypeInput,
  CreateCurrencyInput,
  CreateBoxInput,
  UpdateBoxInput,
  AddSadaqahInput,
} from "../shared/schemas";

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
