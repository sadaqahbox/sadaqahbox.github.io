/**
 * Server URL Configuration Hook
 *
 * Manages the API server URL in localStorage.
 */

import { useState, useEffect, useCallback } from "react";
import {
  SERVER_URL_STORAGE_KEY,
  normalizeServerUrl,
  getApiBaseUrl,
  getAuthBaseUrl,
  getPresetApiUrl,
  buildApiUrl,
  testServerConnection,
} from "@/lib/server-config";

export {
  getApiBaseUrl,
  getAuthBaseUrl,
  getPresetApiUrl,
  buildApiUrl,
};

export interface ServerUrlConfig {
  url: string;
  isConfigured: boolean;
  setUrl: (url: string) => void;
  reset: () => void;
  testConnection: () => Promise<{ success: boolean; error?: string }>;
}

export function useServerUrl(): ServerUrlConfig {
  const [url, setUrlState] = useState<string>("");
  const [isConfigured, setIsConfigured] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (stored !== null) {
      setUrlState(stored);
      setIsConfigured(true);
    }
  }, []);

  const setUrl = useCallback((newUrl: string) => {
    const normalized = normalizeServerUrl(newUrl);
    if (!normalized) {
      localStorage.removeItem(SERVER_URL_STORAGE_KEY);
      setUrlState("");
      setIsConfigured(false);
    } else {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
      setUrlState(normalized);
      setIsConfigured(true);
    }
  }, []);

  const reset = useCallback(() => {
    localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    setUrlState("");
    setIsConfigured(false);
  }, []);

  const testConnection = useCallback(async () => {
    return testServerConnection(url || getApiBaseUrl());
  }, [url]);

  return {
    url,
    isConfigured,
    setUrl,
    reset,
    testConnection,
  };
}
