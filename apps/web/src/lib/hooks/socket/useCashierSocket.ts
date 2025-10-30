"use client";

import { toast } from "sonner";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";

interface UseCashierSocketOptions {
  enableToast?: boolean;
  onTableBatchUpdated?: (data: any) => void;
  onMenuAvailabilityChanged?: (data: any) => void;
  onPaymentCompleted?: (data: any) => void;
  onPaymentFailed?: (data: any) => void;
  onOrderCancelled?: (data: any) => void; // FIXED: ORDER_CANCELLED bukan PAYMENT_CANCELLED
  onSessionExpired?: (data: any) => void;
  onQrScanned?: (data: any) => void;
}

/**
 * Cashier Socket Hook
 *
 * Subscribe to STAFF room for:
 * - Real-time table availability
 * - Menu stock updates
 * - Payment status notifications
 * - Order cancellation (when payment failed/timeout)
 * - Guest session expiry
 */
export function useCashierSocket(options: UseCashierSocketOptions = {}) {
  const {
    enableToast = true,
    onTableBatchUpdated,
    onMenuAvailabilityChanged,
    onPaymentCompleted,
    onPaymentFailed,
    onOrderCancelled, // FIXED
    onSessionExpired,
    onQrScanned,
  } = options;

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleTableBatchUpdated = (data: any) => {
    console.log("📊 TABLE_BATCH_UPDATED:", data);

    // Data format: { tableIds: number[], newStatus: string, updatedCount: number, timestamp }
    if (enableToast && data.updatedCount > 0) {
      const statusMessages: Record<string, string> = {
        AVAILABLE: "tersedia",
        OCCUPIED: "terisi",
        RESERVED: "direservasi",
        MAINTENANCE: "dalam perbaikan",
      };

      const statusText = statusMessages[data.newStatus] || data.newStatus;
      toast.info(`${data.updatedCount} meja ${statusText}`, {
        duration: 2000,
      });
    }

    onTableBatchUpdated?.(data);
  };

  const handleMenuAvailabilityChange = (data: any) => {
    console.log("📦 MENU_AVAILABILITY_CHANGED:", data);

    if (enableToast && data.isAvailable === false) {
      toast.warning(`Menu tidak tersedia: ${data.menuItemName}`, {
        description: "Stok bahan habis",
        duration: 3000,
      });
    }

    onMenuAvailabilityChanged?.(data);
  };

  const handlePaymentCompleted = (data: any) => {
    console.log("✅ PAYMENT_COMPLETED:", data);

    if (enableToast) {
      toast.success("Pembayaran berhasil!", {
        description: `Order #${data.orderId}`,
        duration: 3000,
      });
    }

    onPaymentCompleted?.(data);
  };

  const handlePaymentFailed = (data: any) => {
    console.log("❌ PAYMENT_FAILED:", data);

    if (enableToast) {
      toast.error("Pembayaran gagal", {
        description: data.reason || "Terjadi kesalahan",
        duration: 4000,
      });
    }

    onPaymentFailed?.(data);
  };

  // FIXED: Handle ORDER_CANCELLED (bukan PAYMENT_CANCELLED)
  // Triggered when order dibatalkan (payment timeout, manual cancel, etc)
  const handleOrderCancelled = (data: any) => {
    console.log("🚫 ORDER_CANCELLED:", data);

    if (enableToast) {
      toast.warning("Order dibatalkan", {
        description: `Order #${data.orderId} - Stock dikembalikan`,
        duration: 4000,
      });
    }

    onOrderCancelled?.(data);
  };

  const handleSessionExpired = (data: any) => {
    console.log("⏰ SESSION_EXPIRED:", data);

    if (enableToast) {
      toast.info(`Sesi guest berakhir`, {
        description: `Meja ${data.tableLabel || data.tableId} tersedia kembali`,
        duration: 3000,
      });
    }

    onSessionExpired?.(data);
  };

  const handleQrScanned = (data: any) => {
    console.log("📱 QR_SCANNED:", data);

    if (enableToast) {
      toast.info(`Customer scan QR`, {
        description: `Meja ${data.tableLabel} sedang digunakan`,
        duration: 2500,
      });
    }

    onQrScanned?.(data);
  };

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  const { isConnected } = useBaseSocket({
    rooms: [SocketRoom.STAFF, SocketRoom.MANAGEMENT],

    eventHandlers: {
      [SocketEvent.TABLE_BATCH_UPDATED]: handleTableBatchUpdated,
      [SocketEvent.MENU_AVAILABILITY_CHANGED]: handleMenuAvailabilityChange,
      [SocketEvent.PAYMENT_COMPLETED]: handlePaymentCompleted,
      [SocketEvent.PAYMENT_FAILED]: handlePaymentFailed,
      [SocketEvent.ORDER_CANCELED]: handleOrderCancelled,
      [SocketEvent.SESSION_EXPIRED]: handleSessionExpired,
      [SocketEvent.QR_SCANNED]: handleQrScanned,
    },

    queryKeysToInvalidate: [
      ["tables", "floor"],
      ["menu", "customer"],
      ["payments"],
      ["orders"],
    ],

    deps: [enableToast],
  });

  return {
    isConnected,
  };
}
