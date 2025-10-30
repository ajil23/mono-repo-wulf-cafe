"use client";

import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useStaffDashboardStore } from "../../stores/staffDashboard.store";
import { useBaseSocket } from "./useBaseSocket";

interface UseStaffDashboardSocketOptions {
  enableToast?: boolean;
}

/**
 * Staff Dashboard Socket Hook (Refactored)
 *
 * Handles:
 * - Auto join/leave STAFF room
 * - Listen to order & table events
 * - Add activities to dashboard store
 * - Auto invalidate dashboard queries
 */
export function useStaffDashboardSocket(
  options: UseStaffDashboardSocketOptions = {}
) {
  const addActivity = useStaffDashboardStore((s) => s.addActivity);

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleOrderCreated = (data: any) => {
    console.log("📦 Order created:", data);

    const tableInfo = data.tableLabel
      ? data.tableLabel
      : `Reservation #${data.reservationId || "N/A"}`;

    addActivity({
      type: "order",
      action: "New order received",
      table: tableInfo,
      time: "Just now",
    });
  };

  const handleOrderStatusChanged = (data: any) => {
    console.log("🔄 Order status changed:", data);

    // Only add activity for meaningful status changes
    if (data.newStatus === "COMPLETED") {
      addActivity({
        type: "completed",
        action: "Order completed",
        table: data.tableLabel || `Order #${data.orderId}`,
        time: "Just now",
      });
    }
  };

  const handleOrderReady = (data: any) => {
    console.log("✅ Order ready for serving:", data);

    addActivity({
      type: "ready",
      action: "Order ready to serve",
      table: data.tableLabel || `Order #${data.orderId}`,
      time: "Just now",
    });
  };

  const handleBatchTableCleanup = (data: any) => {
    console.log("🧹 Multiple tables cleaned:", data);

    // Add single activity for batch cleanup
    const tableLabels =
      data.tableIds?.map((id: number) => `Table #${id}`).join(", ") ||
      "Multiple";

    addActivity({
      type: "cleanup",
      action: `${data.tableIds?.length || 0} tables cleaned`,
      table: tableLabels,
      time: "Just now",
    });
  };

  const handleTablesBatchUpdated = (data: any) => {
    console.log("📊 Batch table status updated:", data);

    // Only add activity for RESERVED tables
    if (data.newStatus === "RESERVED" && Array.isArray(data.tableIds)) {
      data.tableIds.forEach((tableId: number) => {
        addActivity({
          type: "reservation",
          action: "Table reserved",
          table: `Table #${tableId}`,
          time: "Just now",
        });
      });
    }
  };

  const handleKitchenTicketCreated = (data: any) => {
    console.log("🍳 Kitchen ticket created:", data);
    // No activity needed, just invalidate kitchen stats
  };

  const handleOrderItemReady = (data: any) => {
    console.log("🍽️ Order item ready:", data);
    // No activity needed, just invalidate kitchen stats
  };

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  const { isConnected } = useBaseSocket({
    rooms: SocketRoom.STAFF,

    eventHandlers: {
      [SocketEvent.ORDER_CREATED]: handleOrderCreated,
      [SocketEvent.ORDER_STATUS_CHANGED]: handleOrderStatusChanged,
      [SocketEvent.ORDER_READY_FOR_SERVING]: handleOrderReady,
      [SocketEvent.TABLES_BATCH_CLEANUP_COMPLETED]: handleBatchTableCleanup,
      [SocketEvent.TABLE_BATCH_UPDATED]: handleTablesBatchUpdated,
      [SocketEvent.KITCHEN_TICKET_CREATED]: handleKitchenTicketCreated,
      [SocketEvent.ORDER_ITEM_READY]: handleOrderItemReady,
    },

    queryKeysToInvalidate: [
      ["orders", "dashboard-preparing"],
      ["orders", "dashboard-ready"],
      ["kitchen", "dashboard-stats"],
      ["tables", "floor"],
    ],
  });

  return {
    isConnected,
  };
}
