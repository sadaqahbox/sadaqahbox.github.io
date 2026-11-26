/**
 * External Exchange Rate & Gold Price Providers
 *
 * Pure HTTP provider fetchers with timeouts and canonical crypto mappings.
 */

import { logger } from "../shared/logger";

const API_TIMEOUT_MS = 5000;

export interface RateProviderConfig {
  GOLD_API_TOKEN?: string;
  COINGECKO_API_KEY?: string;
  CRYPTOCOMPARE_API_KEY?: string;
}

export interface ProviderApiResponse {
  rates: Map<string, number>;
  source: string;
}

/**
 * Canonical mapping of CoinGecko coin IDs -> ticker symbols.
 * Single source of truth used by both CryptoCompare and CoinGecko fetchers.
 */
export const COINGECKO_ID_TO_CODE: Record<string, string> = {
  bitcoin: "BTC",
  ethereum: "ETH",
  binancecoin: "BNB",
  ripple: "XRP",
  cardano: "ADA",
  solana: "SOL",
  polkadot: "DOT",
  dogecoin: "DOGE",
  "avalanche-2": "AVAX",
  chainlink: "LINK",
  litecoin: "LTC",
  uniswap: "UNI",
  stellar: "XLM",
  tether: "USDT",
  "usd-coin": "USDC",
  "bitcoin-cash": "BCH",
  cronos: "CRO",
  dai: "DAI",
  "hedera-hashgraph": "HBAR",
  "internet-computer": "ICP",
  kaspa: "KAS",
  "leo-token": "LEO",
  near: "NEAR",
  pepe: "PEPE",
  "shiba-inu": "SHIB",
  sui: "SUI",
  "the-open-network": "TON",
  tron: "TRX",
  vechain: "VET",
  aptos: "APT",
  polygon: "MATIC",
  cosmos: "ATOM",
  filecoin: "FIL",
  "ethereum-classic": "ETC",
  algorand: "ALGO",
  arbitrum: "ARB",
  optimism: "OP",
  "immutable-x": "IMX",
  "the-graph": "GRT",
  stacks: "STX",
};

export const CRYPTO_CODES: string[] = Object.values(COINGECKO_ID_TO_CODE);
export const CRYPTO_CODE_SET = new Set<string>(CRYPTO_CODES);

async function fetchWithTimeout(url: string, options?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
}

function invertRatesToUsd(
  rawRates: Record<string, number>,
  source: string
): ProviderApiResponse {
  const rates = new Map<string, number>();
  for (const [code, rate] of Object.entries(rawRates)) {
    if (typeof rate === "number" && rate > 0) {
      rates.set(code.toUpperCase(), 1 / rate);
    }
  }
  logger.info(`${source}: fetched ${rates.size} rates`);
  return { rates, source };
}

export async function fetchFromFawazAhmed0(): Promise<ProviderApiResponse> {
  const response = await fetchWithTimeout(
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as { usd?: Record<string, number> };
  if (!data.usd) throw new Error("No rates in response");

  return invertRatesToUsd(data.usd, "fawazahmed0");
}

export async function fetchFromExchangeRateAPI(): Promise<ProviderApiResponse> {
  const response = await fetchWithTimeout("https://open.er-api.com/v6/latest/USD", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as { rates?: Record<string, number> };
  if (!data.rates) throw new Error("No rates in response");

  return invertRatesToUsd(data.rates, "exchangerate-api");
}

export async function fetchFromFrankfurter(): Promise<ProviderApiResponse> {
  const response = await fetchWithTimeout("https://api.frankfurter.app/latest?from=USD", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as { rates?: Record<string, number> };
  if (!data.rates) throw new Error("No rates in response");

  return invertRatesToUsd(data.rates, "frankfurter");
}

export async function fetchFromExchangerateHost(): Promise<ProviderApiResponse> {
  const response = await fetchWithTimeout("https://api.exchangerate.host/latest?base=USD", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as { rates?: Record<string, number> };
  if (!data.rates) throw new Error("No rates in response");

  return invertRatesToUsd(data.rates, "exchangerate-host");
}

export async function fetchFromCryptoCompare(
  apiKey?: string
): Promise<ProviderApiResponse> {
  const tsyms = CRYPTO_CODES.join(",");
  const apiKeyParam = apiKey ? `&api_key=${apiKey}` : "";
  const response = await fetchWithTimeout(
    `https://min-api.cryptocompare.com/data/price?fsym=USD&tsyms=${tsyms}${apiKeyParam}`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as Record<string, number> & {
    Response?: string;
    Message?: string;
  };
  if (data.Response === "Error") throw new Error(data.Message ?? "API error");

  return invertRatesToUsd(data, "cryptocompare");
}

export async function fetchFromCoinGecko(
  apiKey?: string
): Promise<ProviderApiResponse> {
  const cryptoIds = Object.keys(COINGECKO_ID_TO_CODE).join(",");
  const url = apiKey
    ? `https://pro-api.coingecko.com/api/v3/simple/price?ids=${cryptoIds}&vs_currencies=usd&x_cg_pro_api_key=${apiKey}`
    : `https://api.coingecko.com/api/v3/simple/price?ids=${cryptoIds}&vs_currencies=usd`;

  const response = await fetchWithTimeout(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = (await response.json()) as Record<string, { usd?: number }>;
  const rates = new Map<string, number>();
  for (const [id, price] of Object.entries(data)) {
    const code = COINGECKO_ID_TO_CODE[id];
    if (code && price.usd) {
      rates.set(code, price.usd);
    }
  }
  logger.info(`coingecko: fetched ${rates.size} crypto rates`);
  return { rates, source: "coingecko" };
}

export async function fetchGoldFromGoldAPI(token: string): Promise<number> {
  const response = await fetchWithTimeout("https://www.goldapi.io/api/XAU/USD", {
    headers: {
      "x-access-token": token,
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as { price?: number };
  if (!data.price) throw new Error("No price in response");
  return data.price;
}

export async function fetchGoldFromMetalsLive(): Promise<number> {
  const response = await fetchWithTimeout("https://api.metals.live/v1/spot/gold", {
    headers: { "User-Agent": "SadaqahBox/1.0" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as Array<{ price?: number }>;
  if (!Array.isArray(data) || !data[0]?.price) {
    throw new Error("Invalid response format");
  }
  return data[0].price;
}

export async function fetchGoldFromGoldPrice(): Promise<number> {
  const response = await fetchWithTimeout("https://data-asg.goldprice.org/dbXRates/USD", {
    headers: { "User-Agent": "SadaqahBox/1.0" },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as { items?: Array<{ xauPrice?: number }> };
  if (!data.items?.[0]?.xauPrice) throw new Error("No price in response");
  return data.items[0].xauPrice;
}
