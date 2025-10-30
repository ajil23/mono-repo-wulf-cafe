"use client";

import { toast } from "sonner";
import { SocketEvent, SocketRoom, OrderStatus } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";

interface UseOrderTrackingSocketOptions {
  orderId: number;
  tableIds?: number[];
  // NEW: Required for filtering events
  guestSessionId?: string | null;
  onStatusChanged?: (status: OrderStatus) => void;
  onOrderReady?: () => void;
  enableToast?: boolean;
}

/**
 * Customer Order Tracking Socket Hook (Multi-Device Support)
 *
 * CRITICAL CHANGES:
 * - Now filters events by BOTH orderId AND guestSessionId
 * - Prevents cross-device event leakage at same table
 */
export function useOrderTrackingSocket(options: UseOrderTrackingSocketOptions) {
  const {
    orderId,
    tableIds = [],
    guestSessionId,
    onStatusChanged,
    onOrderReady,
    enableToast = true,
  } = options;

  // ===============================================
  // EVENT HANDLERS (with session filtering)
  // ===============================================

  const handleStatusChange = (data: any) => {
    // STEP 1: Filter by orderId (existing)
    if (data.orderId !== orderId) return;

    // STEP 2: Filter by guestSessionId (NEW - CRITICAL!)
    // Only process events for THIS device's order
    if (guestSessionId && data.guestSessionId) {
      if (data.guestSessionId !== guestSessionId) {
        console.log("🚫 Ignoring status change for different session", {
          mySessionId: guestSessionId,
          eventSessionId: data.guestSessionId,
          orderId: data.orderId,
        });
        return;
      }
    }

    console.log("📄 ORDER_STATUS_CHANGED (for my session):", data.status);

    if (enableToast) {
      const messages: Record<OrderStatus, string> = {
        PENDING: "Menunggu pembayaran",
        PENDING_ARRIVAL: "Menunggu kedatangan Anda",
        PREPARING: "Pesanan sedang disiapkan",
        READY: "Pesanan siap disajikan!",
        SERVED: "Pesanan telah disajikan",
        COMPLETED: "Pesanan selesai",
        CANCELED: "Pesanan dibatalkan",
      };
      const message = messages[data.status as OrderStatus];
      if (message) {
        toast.info(message, { duration: 3000 });
      }
    }

    onStatusChanged?.(data.status);
  };

  const handleOrderReady = (data: any) => {
    // Filter by orderId
    if (data.orderId !== orderId) return;

    // NEW: Filter by guestSessionId
    if (guestSessionId && data.guestSessionId) {
      if (data.guestSessionId !== guestSessionId) {
        return;
      }
    }

    console.log("✅ ORDER_READY_FOR_SERVING (for my session)");

    if (enableToast) {
      toast.success("Pesanan Anda sudah siap!", {
        duration: 4000,
        icon: "🍽️",
      });
    }

    onOrderReady?.();
  };

  // ===============================================
  // DYNAMIC ROOMS GENERATION
  // ===============================================

  const tableRooms = tableIds.map((id) => `${SocketRoom.TABLE_PREFIX}${id}`);

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  const { isConnected } = useBaseSocket({
    rooms: tableRooms,

    eventHandlers: {
      [SocketEvent.ORDER_STATUS_CHANGED]: handleStatusChange,
      [SocketEvent.ORDER_READY_FOR_SERVING]: handleOrderReady,
    },

    queryKeysToInvalidate: [],

    // CRITICAL: Add guestSessionId to deps
    deps: [orderId, tableIds, guestSessionId, enableToast],
  });

  return {
    isConnected,
  };
}
