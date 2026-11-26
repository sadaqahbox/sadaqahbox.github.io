/**
 * Stats-related TanStack Query hooks
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { statsApi } from "@/api/client";
import { queryKeys } from "@/lib/query-client";
import type { Stats, PrimaryCurrency, TotalValueExtraEntry } from "@/types";

export type { Stats as DashboardStats, PrimaryCurrency, TotalValueExtraEntry };

export function useDashboardStats() {
  return useQuery({
    queryKey: queryKeys.stats.dashboard,
    queryFn: () => statsApi.get(),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useRefreshStats() {
  const qc = useQueryClient();

  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.stats.all });
  };
}
