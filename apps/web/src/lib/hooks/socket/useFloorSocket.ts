"use client";

import { toast } from "sonner";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";

interface UseFloorSocketOptions {
  onTableStatusChanged?: (data: any) => void;
  onTableCleanupCompleted?: (data: any) => void;
  onBatchCleanupCompleted?: (data: any) => void;
}

/**
 * Floor Socket Hook (Refactored)
 *
 * Handles:
 * - Auto join/leave STAFF room
 * - Listen to table and order events
 * - Show toast notifications
 * - Auto invalidate floor tables queries
 */
export function useFloorSocket(options: UseFloorSocketOptions = {}) {
  const { onTableStatusChanged, onTableCleanupCompleted, onBatchCleanupCompleted } = options;

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleTableBatchUpdated = (data: any) => {
    if (!data || !data.tableIds) return;

    console.log("📊 Batch table status updated:", data);

    if (options.onTableStatusChanged) {
      options.onTableStatusChanged(data);
    }

    toast.info(`Batch update: ${data.tableIds.length} tables`, {
      duration: 3000,
    });
  };

  // Handler: Batch Cleanup Completed
  const handleBatchCleanupCompleted = (data: any) => {
    console.log("🧹 Batch cleanup completed:", data);

    // Optional custom handler
    if (options.onBatchCleanupCompleted) {
      options.onBatchCleanupCompleted(data);
    }

    // Show success toast
    toast.success(`${data.count} tables cleaned!`, {
      duration: 3000,
    });
  };

  const handleOrderCreated = (data: any) => {
    console.log("📦 Order created:", data);
    toast.info(`New order created for Table ${data.tableIds}`, {
      duration: 2000,
    });
  };

  const handleOrderStatusChanged = (data: any) => {
    console.log("🔄 Order status changed:", data);
    toast.info(
      `Order #${data.orderId} for Table ${data.tableIds}: ${data.newStatus}`,
      { duration: 2000 }
    );
  };

  const handleOrderCanceled = (data: any) => {
    console.log("❌ Order canceled:", data);
    toast.warning(`Order #${data.orderId} canceled`, { duration: 2000 });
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
      [SocketEvent.TABLE_BATCH_UPDATED]: handleTableBatchUpdated,
      [SocketEvent.TABLES_BATCH_CLEANUP_COMPLETED]: handleBatchCleanupCompleted,
    },

    queryKeysToInvalidate: [
      ["tables", "floor"],
    ],
  });

  return {
    isConnected,
  };
}
