"use client";

import { useRouter } from "next/navigation";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { toast } from "sonner";
import { useCartStore } from "@/lib/stores/cart.store";
import { useBaseSocket } from "./useBaseSocket";

interface UseMenuSocketOptions {
  tableIds?: number[] | null;
  onAvailabilityChanged?: (data: {
    changedItems: Array<{
      id: number;
      name: string;
      category?: string;
      isAvailable: boolean;
    }>;
    summary: {
      totalChanged: number;
      becameUnavailable: number;
      becameAvailable: number;
    };
    ingredientName: string;
    message: string;
  }) => void;
  enableAutoRefetch?: boolean;
  refetchMenu?: () => void;
}

/**
 * Menu Socket Hook (Updated)
 *
 * CHANGES:
 * - Updated data structure for MENU_AVAILABILITY_CHANGED event
 * - Now receives: changedItems, summary, ingredientName, message
 * - Only triggers when availability actually changes (not minor stock changes)
 */
export function useMenuSocket(options: UseMenuSocketOptions = {}) {
  const {
    tableIds = [],
    onAvailabilityChanged,
    enableAutoRefetch = true,
    refetchMenu,
  } = options;
  const router = useRouter();
  const clearSession = useCartStore((s) => s.clearSession);

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleSessionExpired = () => {
    console.log("⏰ Session expired");

    toast.error("Sesi Anda telah berakhir. Silakan scan QR lagi.");
    clearSession();
    router.push("/");
  };

  const handleMenuAvailabilityChanged = (data: any) => {
    console.log("📊 Menu availability changed:", data);

    // Auto refetch menu data
    if (enableAutoRefetch && refetchMenu) {
      console.log("🔄 Auto refetching menu...");
      refetchMenu();
    }

    // Show toast based on summary
    const { summary } = data;

    if (summary?.becameUnavailable > 0) {
      toast.warning("Ketersediaan menu berubah", {
        description: `${summary.becameUnavailable} menu tidak tersedia karena ${data.ingredientName} habis.`,
        duration: 4000,
      });
    }

    if (summary?.becameAvailable > 0) {
      toast.success("Menu tersedia kembali!", {
        description: `${summary.becameAvailable} menu kembali tersedia - ${data.ingredientName} telah diisi ulang.`,
        duration: 4000,
      });
    }

    // Call custom handler
    onAvailabilityChanged?.(data);
  };

  // ===============================================
  // DYNAMIC ROOMS GENERATION
  // ===============================================

  const rooms = [
    SocketRoom.CUSTOMERS,
    ...(Array.isArray(tableIds) && tableIds.length > 0
      ? tableIds.map((id) => `${SocketRoom.TABLE_PREFIX}${id}`)
      : []),
  ];

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  useBaseSocket({
    rooms,

    eventHandlers: {
      [SocketEvent.SESSION_EXPIRED]: handleSessionExpired,
      [SocketEvent.MENU_AVAILABILITY_CHANGED]: handleMenuAvailabilityChanged,
    },

    queryKeysToInvalidate: [],

    deps: [tableIds],
  });

  return {};
}
