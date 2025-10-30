"use client";

import { toast } from "sonner";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";

interface UseStaffOrderSocketOptions {
  onOrderCreated?: (data: any) => void;
  onOrderStatusChanged?: (data: any) => void;
  onOrderCanceled?: (data: any) => void;
  enableToast?: boolean;
}

/**
 * Staff Order Socket Hook (Refactored)
 *
 * Handles:
 * - Auto join/leave STAFF room
 * - Listen to order events
 * - Show toast notifications
 * - Auto invalidate orders queries
 */
export function useStaffOrderSocket(options: UseStaffOrderSocketOptions = {}) {
  const { onOrderCreated, onOrderStatusChanged, onOrderCanceled, enableToast = true } = options;

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleOrderCreated = (data: any) => {
    console.log("📦 New order created:", data);

    // Toast notification
    if (enableToast) {
      const tableInfo = data.tableId
        ? `Table ${data.tableId}`
        : `Reservation #${data.reservationId}`;

      toast.success(`New Order: ${tableInfo}`, {
        description: `${
          data.itemCount
        } items • Rp ${data.totalAmount.toLocaleString()}`,
        duration: 4000,
        icon: "🔔",
      });
    }

    // Custom handler
    if (onOrderCreated) {
      onOrderCreated(data);
    }
  };

  const handleOrderStatusChanged = (data: any) => {
    console.log("🔄 Order status changed:", data);

    // Toast notification (optional, bisa di-disable kalau terlalu banyak)
    if (enableToast && data.newStatus === "READY") {
      toast.info(`Order #${data.orderId} is READY for serving`, {
        duration: 3000,
        icon: "✅",
      });
    }

    // Custom handler
    if (onOrderStatusChanged) {
      onOrderStatusChanged(data);
    }
  };

  const handleOrderCanceled = (data: any) => {
    console.log("❌ Order canceled:", data);

    // Toast notification
    if (enableToast) {
      toast.warning(`Order #${data.orderId} canceled`, {
        description: data.reason || "No reason provided",
        duration: 3000,
      });
    }

    // Custom handler
    if (onOrderCanceled) {
      onOrderCanceled(data);
    }
  };

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  const { isConnected } = useBaseSocket({
    rooms: SocketRoom.STAFF,

    eventHandlers: {
      [SocketEvent.ORDER_CREATED]: handleOrderCreated,
      [SocketEvent.ORDER_STATUS_CHANGED]: handleOrderStatusChanged,
      [SocketEvent.ORDER_CANCELED]: handleOrderCanceled,
    },

    queryKeysToInvalidate: [
      ["orders"],
    ],
  });

  return {
    isConnected,
  };
}
