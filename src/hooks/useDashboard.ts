/**
 * Dashboard hook using TanStack Query
 */

import { useState, useCallback, useEffect } from "react";
import { useBoxes, useCreateBox, useDeleteBox } from "@/hooks";
import { authClient } from "@/lib/auth/client";
import type { Box } from "@/types";

export interface UseDashboardReturn {
  boxes: Box[];
  selectedBox: Box | null;
  showCreateForm: boolean;
  loading: boolean;
  isLoadingBoxes: boolean;
  error: Error | null;
  setSelectedBox: (box: Box | null) => void;
  setShowCreateForm: (show: boolean) => void;
  handleBoxCreated: (box: Box) => void;
  handleBoxDeleted: (boxId: string) => void;
  handleBoxUpdated: (updatedBox: Box) => void;
  refreshData: () => Promise<void>;
  isCreating: boolean;
  isDeleting: boolean;
  createBox: ReturnType<typeof useCreateBox>["mutate"];
}

export function useDashboard(): UseDashboardReturn {
  const [selectedBox, setSelectedBox] = useState<Box | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const session = authClient.useSession();

  const {
    data: boxes = [],
    isLoading: boxesLoading,
    error: boxesError,
    refetch: refetchBoxes,
  } = useBoxes();

  useEffect(() => {
    if (boxes.length === 0) {
      if (selectedBox) {
        setSelectedBox(null);
      }
      return;
    }

    if (selectedBox) {
      const updated = boxes.find((b) => b.id === selectedBox.id);
      if (!updated) {
        setSelectedBox(null);
      } else if (updated !== selectedBox) {
        setSelectedBox(updated);
      }
      return;
    }

    const defaultBoxId = session.data?.user?.defaultBoxId;
    if (defaultBoxId) {
      const defaultBox = boxes.find((b) => b.id === defaultBoxId);
      if (defaultBox) {
        setSelectedBox(defaultBox);
        return;
      }
    }

    setSelectedBox(boxes[0] ?? null);
  }, [boxes, selectedBox, session.data?.user?.defaultBoxId]);

  const { mutate: createBox, isPending: isCreating } = useCreateBox();
  const { mutate: deleteBox, isPending: isDeleting } = useDeleteBox();

  const refreshData = useCallback(async () => {
    await refetchBoxes();
  }, [refetchBoxes]);

  const handleBoxCreated = useCallback((box: Box) => {
    setShowCreateForm(false);
    setSelectedBox(box);
  }, []);

  const handleBoxDeleted = useCallback(
    (boxId: string) => {
      if (selectedBox?.id === boxId) {
        setSelectedBox(null);
      }
      deleteBox(boxId);
    },
    [deleteBox, selectedBox]
  );

  const handleBoxUpdated = useCallback(
    (updatedBox: Box) => {
      if (selectedBox?.id === updatedBox.id) {
        setSelectedBox(updatedBox);
      }
    },
    [selectedBox]
  );

  return {
    boxes,
    selectedBox,
    showCreateForm,
    loading: boxesLoading,
    isLoadingBoxes: boxesLoading,
    error: boxesError as Error | null,
    setSelectedBox,
    setShowCreateForm,
    handleBoxCreated,
    handleBoxDeleted,
    handleBoxUpdated,
    refreshData,
    isCreating,
    isDeleting,
    createBox,
  };
}
