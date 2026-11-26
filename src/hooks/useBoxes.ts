/**
 * Box-related TanStack Query hooks
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { boxesApi } from "@/api/client";
import { authClient } from "@/lib/auth/client";
import { queryKeys, queryClient } from "@/lib/query-client";
import type { Box, CreateBoxBody } from "@/api/client";

const DEFAULT_BOXES_OPTIONS = {};

export function useBoxes(
  options: { sortBy?: string; sortOrder?: string } = DEFAULT_BOXES_OPTIONS
) {
  return useQuery({
    queryKey: queryKeys.boxes.list(options),
    queryFn: () => boxesApi.getAll(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useBox(id: string | null) {
  return useQuery({
    queryKey: queryKeys.boxes.detail(id || ""),
    queryFn: () => (id ? boxesApi.getById(id) : Promise.resolve(null)),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateBox() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateBoxBody) => boxesApi.create(data),
    onSuccess: (newBox) => {
      qc.setQueriesData<Box[]>(
        { queryKey: queryKeys.boxes.lists },
        (old) => (old ? [newBox, ...old] : [newBox])
      );
      qc.setQueryData(queryKeys.boxes.detail(newBox.id), newBox);

      const firstList = qc.getQueryData<Box[]>(queryKeys.boxes.list({}));
      if (!firstList || firstList.length <= 1) {
        authClient.updateUser({ defaultBoxId: newBox.id });
      }

      qc.invalidateQueries({ queryKey: queryKeys.boxes.all });
      qc.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}

export function useSetDefaultBox() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (boxId: string) => authClient.updateUser({ defaultBoxId: boxId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth"] });
    },
  });
}

export function useUpdateBox() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Box> }) =>
      boxesApi.update(id, data),
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: queryKeys.boxes.detail(id) });
      await qc.cancelQueries({ queryKey: queryKeys.boxes.lists });

      const previousBox = qc.getQueryData<Box>(queryKeys.boxes.detail(id));
      const previousLists = qc.getQueriesData<Box[]>({
        queryKey: queryKeys.boxes.lists,
      });

      if (previousBox) {
        qc.setQueryData(queryKeys.boxes.detail(id), {
          ...previousBox,
          ...data,
        });
      }

      qc.setQueriesData<Box[]>(
        { queryKey: queryKeys.boxes.lists },
        (old) => old?.map((b) => (b.id === id ? { ...b, ...data } : b))
      );

      return { previousBox, previousLists, id };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousBox) {
        qc.setQueryData(queryKeys.boxes.detail(context.id), context.previousBox);
      }
      if (context?.previousLists) {
        for (const [key, data] of context.previousLists) {
          qc.setQueryData(key, data);
        }
      }
    },
    onSettled: (_data, _error, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.boxes.detail(variables.id) });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.lists });
    },
  });
}

export function useDeleteBox() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => boxesApi.delete(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.boxes.lists });

      const previousLists = qc.getQueriesData<Box[]>({
        queryKey: queryKeys.boxes.lists,
      });

      qc.setQueriesData<Box[]>(
        { queryKey: queryKeys.boxes.lists },
        (old) => old?.filter((b) => b.id !== id)
      );

      return { previousLists };
    },
    onError: (_err, _id, context) => {
      if (context?.previousLists) {
        for (const [key, data] of context.previousLists) {
          qc.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.boxes.lists });
      qc.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}

export function useEmptyBox() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (boxId: string) => boxesApi.empty(boxId),
    onSuccess: (data, boxId) => {
      qc.setQueryData(queryKeys.boxes.detail(boxId), data.box);
      qc.setQueriesData<Box[]>(
        { queryKey: queryKeys.boxes.lists },
        (old) => old?.map((b) => (b.id === boxId ? data.box : b))
      );
      qc.invalidateQueries({ queryKey: queryKeys.sadaqahs.list(boxId) });
      qc.invalidateQueries({ queryKey: queryKeys.collections.list(boxId) });
      qc.invalidateQueries({ queryKey: queryKeys.boxes.lists });
      qc.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}

export function prefetchBox(qc: QueryClient, id: string) {
  return qc.prefetchQuery({
    queryKey: queryKeys.boxes.detail(id),
    queryFn: () => boxesApi.getById(id),
    staleTime: 5 * 60 * 1000,
  });
}

export function prefetchBoxes() {
  return queryClient.prefetchQuery({
    queryKey: queryKeys.boxes.lists,
    queryFn: () => boxesApi.getAll(),
    staleTime: 5 * 60 * 1000,
  });
}
