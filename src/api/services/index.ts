/**
 * Services
 *
 * Domain services that encapsulate business logic.
 * Services orchestrate repositories and handle complex operations.
 *
 * @module api/services
 */

export { BaseService, createServiceFactory, type ServiceFactory } from "./base-service";

export {
  BoxService,
  getBoxService,
  type CreateBoxInput,
  type UpdateBoxInput,
  type ListBoxesOptions,
  type ListCollectionsOptions,
} from "./box-service";

export {
  SadaqahService,
  getSadaqahService,
  convertCurrency,
  type AddSadaqahInput,
  type ListSadaqahsOptions,
  type AddSadaqahResult,
  type DeleteSadaqahResult,
} from "./sadaqah-service";

export {
  CurrencyService,
  getCurrencyService,
  type CreateCurrencyInput,
  type UpdateCurrencyInput,
} from "./currency-service";

export {
  CurrencyTypeService,
  getCurrencyTypeService,
  type CreateCurrencyTypeInput,
  type UpdateCurrencyTypeInput,
} from "./currency-type-service";

export {
  StatsService,
  getStatsService,
} from "./stats-service";

export {
  ExchangeRateService,
  getExchangeRateService,
  scheduleRateUpdate,
  calculateGoldValue,
  calculateGoldGrams,
  convertGoldToCurrency,
  type RateResult,
  type CurrencyRate,
} from "./exchange-rate-service";
