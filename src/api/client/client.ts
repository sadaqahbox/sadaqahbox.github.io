import type { z } from "zod";
import { buildApiUrl as buildDynamicApiUrl } from "@/lib/server-config";

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isApiError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "ApiError" &&
      "message" in error)
  );
}

export function isNetworkError(error: unknown): error is TypeError {
  return (
    error instanceof TypeError &&
    (error.message.includes("fetch") ||
      error.message.includes("network") ||
      error.message.includes("Failed to fetch"))
  );
}

export function getErrorMessage(
  error: unknown,
  defaultMessage = "An unexpected error occurred"
): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return defaultMessage;
}

async function request<T extends z.ZodType>(
  endpoint: string,
  schema: T,
  options?: RequestInit
): Promise<z.infer<T>> {
  const res = await fetch(buildDynamicApiUrl(endpoint), {
    credentials: "include",
    ...options,
    headers: {
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const errorData = (await res
      .json()
      .catch(() => ({ error: "Unknown error" }))) as {
      error?: string;
      code?: string;
    };
    throw new ApiError(
      errorData.error || `HTTP ${res.status}`,
      res.status,
      errorData.code
    );
  }

  const data = await res.json();
  return schema.parse(data);
}

function createRequestInit(method: string, body?: unknown): RequestInit {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  return init;
}

export const api = {
  get: <T extends z.ZodType>(endpoint: string, schema: T) =>
    request(endpoint, schema),

  post: <T extends z.ZodType>(endpoint: string, schema: T, body?: unknown) =>
    request(endpoint, schema, createRequestInit("POST", body)),

  put: <T extends z.ZodType>(endpoint: string, schema: T, body?: unknown) =>
    request(endpoint, schema, createRequestInit("PUT", body)),

  patch: <T extends z.ZodType>(endpoint: string, schema: T, body?: unknown) =>
    request(endpoint, schema, createRequestInit("PATCH", body)),

  del: <T extends z.ZodType>(endpoint: string, schema: T) =>
    request(endpoint, schema, { method: "DELETE" }),
};
