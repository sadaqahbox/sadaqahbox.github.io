/**
 * Shared Domain & API Constants
 *
 * Single source of truth used by both backend and frontend.
 */

// ============== API Configuration ==============
export const API_VERSION = "v1";
export const API_PREFIX = `/api/${API_VERSION}`;

// ============== Pagination ==============
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// ============== Rate Limiting ==============
export const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 100;

export const STRICT_RATE_LIMIT_WINDOW_MS = 60_000;
export const STRICT_RATE_LIMIT_MAX_REQUESTS = 10;

// ============== Validation ==============
export const MAX_BOX_NAME_LENGTH = 100;
export const MAX_BOX_DESCRIPTION_LENGTH = 500;
export const MAX_CURRENCY_CODE_LENGTH = 10;
export const MAX_CURRENCY_NAME_LENGTH = 100;

// ============== Caching ==============
export const DEFAULT_CACHE_TTL_SECONDS = 300;
export const CACHE_TTL = {
  CURRENCY: 5 * 60 * 1000,
  BOX_LIST: 30 * 1000,
} as const;

// ============== Currency Defaults (XAU Base) ==============
export const DEFAULT_BASE_CURRENCY_CODE = "XAU";
export const DEFAULT_BASE_CURRENCY_NAME = "Gold";
export const DEFAULT_BASE_CURRENCY_SYMBOL = "XAU";

export const DEFAULT_CURRENCY_CODE = DEFAULT_BASE_CURRENCY_CODE;
export const DEFAULT_CURRENCY_NAME = DEFAULT_BASE_CURRENCY_NAME;
export const DEFAULT_CURRENCY_SYMBOL = DEFAULT_BASE_CURRENCY_SYMBOL;

// ============== Sadaqah Defaults ==============
export const DEFAULT_SADAQAH_VALUE = 1;
export const DEFAULT_SADAQAH_AMOUNT = 1;
export const MAX_SADAQAH_AMOUNT = 1000;

// ============== Box Limits ==============
export const MAX_BOXES_PER_USER = 20;

// ============== ID Prefixes ==============
export const ID_PREFIXES = {
  BOX: "box",
  SADAQAH: "sadaqah",
  COLLECTION: "col",
  CURRENCY: "cur",
  CURRENCY_TYPE: "ctyp",
  RATE_CACHE: "rc",
} as const;

// ============== Default Currency Types ==============
export const DEFAULT_CURRENCY_TYPES = {
  FIAT: { name: "Fiat", description: "Government-issued physical currency" },
  CRYPTO: { name: "Crypto", description: "Digital or cryptocurrency" },
  COMMODITY: { name: "Commodity", description: "Commodity-backed currency (gold, silver, etc.)" },
} as const;

// ============== Validation Patterns ==============
export const VALIDATION_PATTERNS = {
  COLOR_HEX: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
  CURRENCY_CODE: /^[A-Z]{2,10}$/,
  ID_FORMAT: /^(box|sadaqah|col|cur|ctyp)_[0-9]+_[a-zA-Z0-9]+$/,
} as const;
