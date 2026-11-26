import { passkeyClient } from "@better-auth/passkey/client";
import { apiKeyClient, usernameClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { auth } from "@/auth";
import { getAuthBaseUrl } from "@/lib/server-config";

const getBaseURL = (): string => {
  if (typeof window === "undefined") return "";
  const authBase = getAuthBaseUrl();
  if (authBase.startsWith("http")) {
    return authBase;
  }
  return `${window.location.origin}${authBase}`;
};

export const authClient = createAuthClient({
  baseURL: getBaseURL(),
  plugins: [
    usernameClient(),
    apiKeyClient(),
    passkeyClient(),
    inferAdditionalFields<typeof auth>(),
  ],
});

export type AuthClient = typeof authClient;
