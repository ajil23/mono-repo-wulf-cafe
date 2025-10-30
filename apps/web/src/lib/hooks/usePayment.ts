import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { paymentApi } from "@/lib/api/payment.api";
import type {
  QRISPayment,
  GatewayPayment,
  CashPayment,
} from "@wulfcafe/shared";
import { toast } from "sonner";

// NEW: Cash payment hook
export function useProcessCashPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CashPayment) => paymentApi.processCashPayment(data),
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });

      toast.success("Pembayaran tunai berhasil!", {
        description: `Payment ID: ${data.id}`,
      });
    },
    onError: (error: any) => {
      toast.error("Pembayaran gagal", {
        description:
          error.message || "Terjadi kesalahan saat memproses pembayaran",
      });
    },
  });
}

export function useInitiateQRISPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: QRISPayment) => paymentApi.initiateQRISPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function useInitiateGatewayPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: GatewayPayment) =>
      paymentApi.initiateGatewayPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function usePaymentById(paymentId: number, enabled: boolean = true) {
  return useQuery({
    queryKey: ["payment", paymentId],
    queryFn: () => paymentApi.getPaymentById(paymentId),
    enabled: enabled && !!paymentId && paymentId > 0,
    refetchInterval: 3000, // Poll every 3 seconds for payment status
    staleTime: 0,
  });
}

export function usePaymentsByOrder(orderId: number) {
  return useQuery({
    queryKey: ["payments", "order", orderId],
    queryFn: () => paymentApi.getPaymentsByOrder(orderId),
    enabled: !!orderId && orderId > 0,
  });
}
