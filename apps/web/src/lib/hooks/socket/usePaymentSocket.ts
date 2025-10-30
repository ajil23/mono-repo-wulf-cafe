"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SocketEvent } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";

interface UsePaymentSocketOptions {
  orderId?: number;
  paymentId?: number;
  onSuccess?: (data: any) => void;
  onFailure?: (data: any) => void;
  autoRedirect?: boolean;
}

/**
 * Payment Socket Hook (Refactored)
 *
 * TRICKY PARTS:
 * - NO room join (listen to global payment events)
 * - Filter events by orderId/paymentId di handler
 * - Conditional auto-redirect
 * - Need to invalidate specific queries by ID
 */
export function usePaymentSocket({
  orderId,
  paymentId,
  onSuccess,
  onFailure,
  autoRedirect = true,
}: UsePaymentSocketOptions) {
  const router = useRouter();

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handlePaymentCompleted = (payload: any) => {
    // TRICKY: Filter by orderId/paymentId karena tidak join room spesifik
    const isRelevant =
      (orderId && payload.orderId === orderId) ||
      (paymentId && payload.paymentId === paymentId);

    if (!isRelevant) return;

    console.log("✅ Payment completed:", payload);

    // Show success toast
    toast.success("Payment successful! Redirecting...", {
      duration: 2000,
    });

    // Custom callback
    onSuccess?.(payload);

    // Auto-redirect to order tracking
    if (autoRedirect && payload.orderId) {
      setTimeout(() => {
        router.push(`/order/${payload.orderId}`);
      }, 1500);
    }
  };

  const handlePaymentFailed = (payload: any) => {
    // Filter by orderId/paymentId
    const isRelevant =
      (orderId && payload.orderId === orderId) ||
      (paymentId && payload.paymentId === paymentId);

    if (!isRelevant) return;

    console.log("❌ Payment failed:", payload);

    // Show error toast with reason
    toast.error(`Payment failed: ${payload.failureReason || "Unknown error"}`, {
      duration: 4000,
    });

    // Custom callback
    onFailure?.(payload);

    // Auto-redirect back to payment selection
    if (autoRedirect && payload.orderId) {
      setTimeout(() => {
        router.push(`/payment/select?orderId=${payload.orderId}`);
      }, 2000);
    }
  };

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  useBaseSocket({
    // TRICKY: NO room join - listen to global events
    rooms: [],

    eventHandlers: {
      [SocketEvent.PAYMENT_COMPLETED]: handlePaymentCompleted,
      [SocketEvent.PAYMENT_FAILED]: handlePaymentFailed,
    },

    // TRICKY: Query invalidation dengan dynamic key
    queryKeysToInvalidate: [
      ...(paymentId ? [["payment", String(paymentId)]] : []),
      ...(orderId ? [["order", String(orderId)]] : []),
    ],

    // Re-run effect jika orderId/paymentId berubah
    deps: [orderId, paymentId, autoRedirect],
  });

  return {
    // Hook ini tidak perlu return apa-apa
    // Semua logic handled via callbacks
  };
}
