import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orderApi } from "@/lib/api/order.api";
import { useOrderStore } from "@/lib/stores/order.store";
import { useCartStore } from "@/lib/stores/cart.store";
import type { CreateOrderFromQR, CreateWalkInOrder } from "@wulfcafe/shared";
import { toast } from "sonner";

export function useCreateOrderFromQR() {
  const queryClient = useQueryClient();
  const setCurrentOrder = useOrderStore((state) => state.setCurrentOrder);
  const clearCart = useCartStore((state) => state.clearCart);

  return useMutation({
    mutationFn: (data: CreateOrderFromQR) =>
      orderApi.createPendingOrderFromQR(data),
    onSuccess: (data) => {
      // Save order to store
      setCurrentOrder(data.order, data.paymentReference);

      // Clear cart after successful order
      clearCart();

      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

// Walk-in order hook
export function useCreateWalkInOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateWalkInOrder) => orderApi.createWalkInOrder(data),
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["tables", "floor"] });

      toast.success("Pesanan berhasil dibuat!", {
        description: `Order ID: ${data.order.id}`,
      });
    },
    onError: (error: any) => {
      toast.error("Gagal membuat pesanan", {
        description: error.message || "Terjadi kesalahan saat membuat pesanan",
      });
    },
  });
}

// For QR code flow - uses tracking endpoint with guest session
export function useOrderById(orderId: number, enabled: boolean = true) {
  return useQuery({
    queryKey: ["order", orderId],
    queryFn: () => orderApi.getOrderForTracking(orderId),
    enabled: enabled && !!orderId && orderId > 0,
  });
}

// NEW: For staff flow - uses staff endpoint
export function useOrderByIdForStaff(orderId: number, enabled: boolean = true) {
  return useQuery({
    queryKey: ["order", "staff", orderId],
    queryFn: () => orderApi.getOrderById(orderId),
    enabled: enabled && !!orderId && orderId > 0,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
}

export function useConfirmOrderPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      paymentId,
    }: {
      orderId: number;
      paymentId: number;
    }) => orderApi.confirmOrderPayment(orderId, paymentId),
    onSuccess: (_, variables) => {
      // Invalidate order query to refetch latest status
      queryClient.invalidateQueries({
        queryKey: ["order", variables.orderId],
      });
    },
  });
}

// Cancel order hook
export function useCancelOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: number; reason?: string }) =>
      orderApi.cancelOrder(orderId, reason),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });

      toast.success("Order berhasil dibatalkan", {
        description: "Stock telah dikembalikan",
        duration: 3000,
      });
    },
    onError: (error: any) => {
      toast.error("Gagal membatalkan order", {
        description: error.message || "Terjadi kesalahan",
        duration: 4000,
      });
    },
  });
}
