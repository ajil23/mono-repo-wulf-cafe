"use client";

import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useBaseSocket } from "./useBaseSocket";
import { useRef, useEffect } from "react";

export function useAdminSocket() {
  const queryClient = useQueryClient();

  // Debounce refs for card updates (30s)
  // Debounce refs for card updates (30s)
  const lowStockDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const revenueDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const tableDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      if (lowStockDebounceRef.current)
        clearTimeout(lowStockDebounceRef.current);
      if (revenueDebounceRef.current) clearTimeout(revenueDebounceRef.current);
      if (tableDebounceRef.current) clearTimeout(tableDebounceRef.current);
    };
  }, []);

  // ===============================================
  // REALTIME UPDATES (Immediate Invalidation)
  // ===============================================

  // Low stock alert handler (IMMEDIATE toast + list update)
  const handleLowStockAlert = (data: any) => {
    console.log("📦 Low stock alert:", data);

    toast.warning(
      `Low stock: ${data.ingredientName} (${data.currentStock}${
        data.unit || ""
      } remaining)`,
      { duration: 5000 }
    );

    // Immediate invalidation for low stock list
    queryClient.invalidateQueries({ queryKey: ["inventory", "low-stock"] });

    // Debounced card update (30s)
    if (lowStockDebounceRef.current) clearTimeout(lowStockDebounceRef.current);
    lowStockDebounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["inventory", "ingredients"] });
    }, 30000);
  };

  // Stock transaction created handler (IMMEDIATE for realtime segment)
  const handleStockTransaction = (data: any) => {
    console.log("📊 Stock transaction:", data);

    // Show toast for significant changes
    if (data.magnitude === "significant") {
      toast.info(
        `Large stock change: ${data.ingredientName} (${
          data.change > 0 ? "+" : ""
        }${data.change})`
      );
    }

    // Immediate invalidation for transaction list (realtime segment)
    queryClient.invalidateQueries({ queryKey: ["inventory", "transactions"] });

    // Debounced update for ingredient list (master data)
    if (lowStockDebounceRef.current) clearTimeout(lowStockDebounceRef.current);
    lowStockDebounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["inventory", "ingredients"] });
    }, 30000);
  };

  // Order created handler (for revenue card update)
  const handleOrderCreated = (data: any) => {
    console.log("🛍️ Order created:", data);

    // Debounced revenue card update (30s)
    if (revenueDebounceRef.current) clearTimeout(revenueDebounceRef.current);
    revenueDebounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["revenue"] });
      queryClient.invalidateQueries({
        queryKey: ["payments", "today-revenue"],
      });
    }, 30000);
  };

  // Payment completed handler (for revenue update)
  const handlePaymentCompleted = (data: any) => {
    console.log("💰 Payment completed:", data);

    // Debounced revenue update (30s)
    if (revenueDebounceRef.current) clearTimeout(revenueDebounceRef.current);
    revenueDebounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["revenue"] });
      queryClient.invalidateQueries({
        queryKey: ["payments", "today-revenue"],
      });
    }, 30000);
  };

  // Table status changed handler (for table count update)
  const handleTableStatusChanged = (data: any) => {
    console.log("🪑 Table status changed:", data);

    // Debounced table card update (10s - faster than others)
    if (tableDebounceRef.current) clearTimeout(tableDebounceRef.current);
    tableDebounceRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
    }, 10000);
  };

  // Table batch updated handler
  const handleTableBatchUpdated = (data: any) => {
    console.log("🪑 Tables batch updated:", data);

    // Immediate update for batch operations
    queryClient.invalidateQueries({ queryKey: ["tables"] });
  };

  // Menu availability changed (affects menu management)
  const handleMenuAvailabilityChanged = (data: any) => {
    console.log("🍽️ Menu availability changed:", data);

    // Only show toast for critical unavailability
    if (!data.isAvailable) {
      toast.warning(`Menu item unavailable: ${data.menuItemName}`);
    }

    // No automatic invalidation - menu is master data
    // Admin will see changes on manual refresh or after mutation
  };

  const { isConnected } = useBaseSocket({
    rooms: [SocketRoom.MANAGEMENT, SocketRoom.STAFF],

    eventHandlers: {
      // Inventory events (realtime segment)
      [SocketEvent.LOW_STOCK_ALERT]: handleLowStockAlert,
      [SocketEvent.STOCK_TRANSACTION_CREATED]: handleStockTransaction,

      // Order/Payment events (for card updates)
      [SocketEvent.ORDER_CREATED]: handleOrderCreated,
      [SocketEvent.PAYMENT_COMPLETED]: handlePaymentCompleted,

      // Table events (for table count)
      [SocketEvent.TABLE_STATUS_CHANGED]: handleTableStatusChanged,
      [SocketEvent.TABLE_BATCH_UPDATED]: handleTableBatchUpdated,
      [SocketEvent.TABLES_BATCH_CLEANUP_COMPLETED]: handleTableBatchUpdated,

      // Menu availability (informational only)
      [SocketEvent.MENU_AVAILABILITY_CHANGED]: handleMenuAvailabilityChanged,
    },

    // Selective query invalidation (realtime data only)
    queryKeysToInvalidate: [
      ["inventory", "transactions"], // Stock transactions (realtime)
      ["inventory", "low-stock"], // Low stock alerts (realtime)
      // Note: No invalidation for master data (staff, menu, ingredients, tables)
    ],
  });

  return { isConnected };
}
