/**
 * Server Connection Provider
 *
 * Manages the server connection state and provides connection checking functionality.
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  SERVER_URL_STORAGE_KEY,
  testServerConnection,
} from "@/lib/server-config";

interface ServerConnectionState {
  isConnected: boolean;
  isChecking: boolean;
  lastError: string | null;
  checkConnection: () => Promise<boolean>;
}

const ServerConnectionContext = createContext<ServerConnectionState | null>(null);

export function useServerConnection(): ServerConnectionState {
  const context = useContext(ServerConnectionContext);
  if (!context) {
    throw new Error("useServerConnection must be used within ServerConnectionProvider");
  }
  return context;
}

export function ServerConnectionProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [lastError, setLastError] = useState<string | null>(null);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    setLastError(null);

    try {
      const result = await testServerConnection();
      setIsConnected(result.success);
      setLastError(result.error ?? null);
      return result.success;
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    checkConnection();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SERVER_URL_STORAGE_KEY) {
        checkConnection();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [checkConnection]);

  return (
    <ServerConnectionContext.Provider
      value={{ isConnected, isChecking, lastError, checkConnection }}
    >
      {children}
    </ServerConnectionContext.Provider>
  );
}
