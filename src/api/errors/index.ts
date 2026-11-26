/**
 * Domain-Specific Errors
 *
 * Structured error types for consistent error handling across the application.
 * Extends the base AppError with domain-specific context.
 *
 * @module api/errors
 */

import { AppError } from "../middleware/error-handler";

export class EntityNotFoundError extends AppError {
  constructor(
    public readonly entity: string,
    public readonly id: string
  ) {
    super(`${entity} with id "${id}" not found`, "NOT_FOUND", 404);
    this.name = "EntityNotFoundError";
  }
}

export class ValidationError extends AppError {
  constructor(
    message: string,
    public readonly details?: unknown
  ) {
    super(message, "VALIDATION_ERROR", 400, details);
    this.name = "ValidationError";
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "Not authorized to perform this action") {
    super(message, "FORBIDDEN", 403);
    this.name = "AuthorizationError";
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHORIZED", 401);
    this.name = "AuthenticationError";
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, "CONFLICT", 409);
    this.name = "ConflictError";
  }
}

export class BusinessRuleError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, "BUSINESS_RULE_VIOLATION", 422, details);
    this.name = "BusinessRuleError";
  }
}

export class BoxError extends AppError {
  constructor(message: string, code: string = "BOX_ERROR", status: number = 400) {
    super(message, code, status);
    this.name = "BoxError";
  }
}

export class BoxNotFoundError extends EntityNotFoundError {
  constructor(id: string) {
    super("Box", id);
    this.name = "BoxNotFoundError";
  }
}

export class BoxValidationError extends ValidationError {
  constructor(message: string, details?: unknown) {
    super(message, details);
    this.name = "BoxValidationError";
  }
}

export class BoxLimitError extends BoxError {
  constructor(limit: number) {
    super(
      `You have reached the maximum limit of ${limit} boxes. Please delete an existing box before creating a new one.`,
      "BOX_LIMIT_REACHED",
      422
    );
    this.name = "BoxLimitError";
  }
}

export class SadaqahError extends AppError {
  constructor(message: string, code: string = "SADAQAH_ERROR", status: number = 400) {
    super(message, code, status);
    this.name = "SadaqahError";
  }
}

export class SadaqahNotFoundError extends EntityNotFoundError {
  constructor(id: string) {
    super("Sadaqah", id);
    this.name = "SadaqahNotFoundError";
  }
}

export class CurrencyError extends AppError {
  constructor(message: string, code: string = "CURRENCY_ERROR", status: number = 400) {
    super(message, code, status);
    this.name = "CurrencyError";
  }
}

export class CurrencyNotFoundError extends EntityNotFoundError {
  constructor(id: string) {
    super("Currency", id);
    this.name = "CurrencyNotFoundError";
  }
}
