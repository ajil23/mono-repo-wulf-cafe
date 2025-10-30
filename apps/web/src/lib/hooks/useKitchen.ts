"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { kitchenApi } from "../api/kitchen.api";
import { useStaffStore } from "../stores/staff.store";
import type { KitchenFilters } from "@wulfcafe/shared";

/**
 * Hook for kitchen dashboard with optimized refetch
 */
export function useKitchenDashboard() {
  return useQuery({
    queryKey: ["kitchen", "dashboard"],
    queryFn: () => kitchenApi.getKitchenDashboard(),
    staleTime: 10000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook for active tickets (PREPARING + READY)
 */
export function useActiveTickets() {
  return useQuery({
    queryKey: ["kitchen", "active"],
    queryFn: () => kitchenApi.getActiveTickets(),
    staleTime: 10000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Single query for all tickets - client-side filtering for smooth UX
 * No loading/blinking on filter changes
 */
export function useKitchenTickets(
  dateFrom?: string,
  dateTo?: string,
  page: number = 1,
  limit: number = 200
) {
  return useQuery({
    queryKey: ["kitchen", "tickets", dateFrom, dateTo, page, limit],
    queryFn: () =>
      kitchenApi.getTicketsWithFilters({ dateFrom, dateTo }, page, limit),
    staleTime: 5000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook for single ticket by order ID
 */
export function useKitchenTicket(orderId: number) {
  return useQuery({
    queryKey: ["kitchen", "ticket", orderId],
    queryFn: () => kitchenApi.getTicketByOrderId(orderId),
    enabled: !!orderId && orderId > 0,
    staleTime: 5000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook for marking order item as ready
 */
export function useMarkItemReady() {
  const queryClient = useQueryClient();
  const user = useStaffStore((s) => s.user);

  return useMutation({
    mutationFn: (data: { orderId: number; orderItemId: number }) => {
      return kitchenApi.markOrderItemReady({
        ...data,
        completedByStaffId: user?.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["kitchen"],
        refetchType: "active",
      });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to mark item as ready");
    },
  });
}
