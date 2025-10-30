"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { tableApi } from "../api/table.api";
import { useStaffStore } from "../stores/staff.store";
import type { TableStatus } from "@wulfcafe/shared";

/**
 * Hook untuk fetch all tables (staff floor monitor)
 */
export function useFloorTables(params?: {
  status?: TableStatus;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: ["tables", "floor", params],
    queryFn: () => tableApi.getAllTables(params),
    staleTime: 0,
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook untuk cleanup multiple tables (reservation only)
 */
export function useCleanupTables() {
  const queryClient = useQueryClient();
  const user = useStaffStore((s) => s.user);

  return useMutation({
    mutationFn: (tableIds: number[]) => {
      if (!user) throw new Error("Staff not authenticated");
      return tableApi.cleanupTables(tableIds, user.id);
    },
    onSuccess: (data) => {
      // Invalidate tables query
      queryClient.invalidateQueries({ queryKey: ["tables", "floor"] });

      // Toast akan dihandle oleh socket listener
      // toast.success(`${data.updated} tables cleaned!`);
    },
    onError: (error: any) => {
      toast.error(error.message || "Batch cleanup failed");
    },
  });
}

/**
 * Hook untuk get single table detail
 */
export function useTableDetail(tableId: number) {
  return useQuery({
    queryKey: ["table", tableId],
    queryFn: () => tableApi.getTableById(tableId),
    enabled: !!tableId && tableId > 0,
    staleTime: 30 * 1000,
  });
}
