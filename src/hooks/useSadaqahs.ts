/**
 * Sadaqah-related TanStack Query hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { sadaqahsApi, boxesApi } from "@/api/client";
import { queryKeys } from "@/lib/query-client";
import type { Sadaqah, Box, Currency } from "@/types";

export interface CreateSadaqahInput {
  boxId: string;
  value: number;
  amount?: number;
  currencyId?: string;
  notes?: string;
}

export interface DeleteSadaqahInput {
  boxId: string;
  sadaqahId: string;
}

export function useSadaqahs(boxId: string | null) {
  return useQuery({
    queryKey: queryKeys.sadaqahs.list(boxId || ""),
    queryFn: async () => {
      if (!boxId) return [];
      return boxesApi.getSadaqahs(boxId);
    },
    enabled: !!boxId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateSadaqah() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSadaqahInput) =>
      boxesApi.addSadaqah(data.boxId, {
        value: data.value,
        amount: data.amount,
        currencyId: data.currencyId,
      }),
    onSuccess: (result, variables) => {
      const currentSadaqahs =
        qc.getQueryData<Sadaqah[]>(queryKeys.sadaqahs.list(variables.boxId)) || [];

      if (result.sadaqahs && result.sadaqahs.length > 0) {
        const currenciesData =
          qc.getQueryData<Currency[]>(queryKeys.currencies.list) || [];

        const newSadaqahsWithCurrency = result.sadaqahs.map((s) => ({
          ...s,
          currency: currenciesData.find((c) => c.id === s.currencyId) || undefined,
        }));

        qc.setQueryData(queryKeys.sadaqahs.list(variables.boxId), [
          ...newSadaqahsWithCurrency,
          ...currentSadaqahs,
        ]);
      }

      if (result.box) {
        qc.setQueryData(queryKeys.boxes.detail(variables.boxId), result.box);
        qc.setQueriesData<Box[]>(
          { queryKey: queryKeys.boxes.lists },
          (old) => old?.map((b) => (b.id === variables.boxId ? result.box : b))
        );
      }

      qc.invalidateQueries({ queryKey: queryKeys.stats.dashboard });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.lists });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.detail(variables.boxId) });
    },
  });
}

export function useDeleteSadaqah() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: DeleteSadaqahInput) =>
      sadaqahsApi.delete(data.boxId, data.sadaqahId),
    onMutate: async (data) => {
      await qc.cancelQueries({
        queryKey: queryKeys.sadaqahs.list(data.boxId),
      });

      const previousSadaqahs = qc.getQueryData<Sadaqah[]>(
        queryKeys.sadaqahs.list(data.boxId)
      );

      if (previousSadaqahs) {
        qc.setQueryData(
          queryKeys.sadaqahs.list(data.boxId),
          previousSadaqahs.filter((s) => s.id !== data.sadaqahId)
        );
      }

      return { previousSadaqahs, boxId: data.boxId };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousSadaqahs) {
        qc.setQueryData(
          queryKeys.sadaqahs.list(context.boxId),
          context.previousSadaqahs
        );
      }
    },
    onSettled: (_data, _error, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.sadaqahs.list(variables.boxId) });
      qc.invalidateQueries({ queryKey: queryKeys.stats.dashboard });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.lists });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.detail(variables.boxId) });
    },
  });
}
