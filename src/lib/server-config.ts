/**
 * Server Configuration Utilities
 *
 * Single source of truth for API/Auth base URLs, normalization, and health checks.
 */

export const SERVER_URL_STORAGE_KEY = "sadaqahbox_server_url";

export function normalizeServerUrl(url: string): string {
  let normalized = url.trim().replace(/\/$/, "");
  if (normalized && !normalized.endsWith("/api")) {
    normalized = `${normalized}/api`;
  }
  return normalized;
}

export function getPresetApiUrl(): string {
  return import.meta.env.VITE_API_URL || "";
}

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return import.meta.env.VITE_API_URL || "/api";
  }

  const stored = localStorage.getItem(SERVER_URL_STORAGE_KEY);
  if (stored) return stored;

  // In static mode, user must explicitly configure a server URL
  if (import.meta.env.VITE_IS_STATIC_BUILD) {
    return "";
  }

  return import.meta.env.VITE_API_URL || "/api";
}

export function getAuthBaseUrl(): string {
  const base = getApiBaseUrl();
  if (base.endsWith("/api")) {
    return `${base}/auth`;
  }
  return `${base.replace(/\/$/, "")}/auth`;
}

export function buildApiUrl(endpoint: string): string {
  const base = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${base}${normalizedEndpoint}`;
}

export function getHealthCheckUrl(apiBase: string): string {
  if (apiBase.startsWith("http")) {
    return `${apiBase}/health`;
  }
  return `${window.location.origin}${apiBase}/health`;
}

export async function testServerConnection(
  apiBase?: string
): Promise<{ success: boolean; error?: string }> {
  const effectiveBase = apiBase ?? getApiBaseUrl();

  if (!effectiveBase) {
    return {
      success: false,
      error: "No server configured. Click 'Server' to configure.",
    };
  }

  try {
    const response = await fetch(getHealthCheckUrl(effectiveBase), {
      method: "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      return {
        success: false,
        error: "Invalid response. Is the API server running?",
      };
    }

    if (!response.ok) {
      return {
        success: false,
        error: `Server returned ${response.status}: ${response.statusText}`,
      };
    }

    const data = await response.json();
    if (
      data &&
      typeof data === "object" &&
      "status" in data &&
      (data.status === "healthy" || data.status === "ok")
    ) {
      return { success: true };
    }

    return {
      success: false,
      error: "Unexpected response format from server",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error - check URL and CORS settings",
    };
  }
}
