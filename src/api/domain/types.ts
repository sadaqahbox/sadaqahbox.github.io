/**
 * Domain types
 *
 * Re-exported from unified schemas for a single source of truth.
 */

export type {
  CurrencyType,
  Currency,
  Box,
  Sadaqah,
  Collection,
  BoxStats,
  BoxSummary,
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
} from "../schemas";

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

export interface ListResult<T> {
  items: T[];
  pagination: import("../schemas").PaginationInfo;
}

export interface DateRange {
  from?: string;
  to?: string;
}
