"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useBaseSocket } from "./useBaseSocket";
import { usePrintQueue } from "../printQueue/usePrintQueue";
import { kitchenApi } from "@/lib/api/kitchen.api";
import type { KitchenReceiptData } from "../printQueue/PrintQueue";

// Sound alert helper
const playKitchenAlert = () => {
  if (typeof window === "undefined") return;

  try {
    const audio = new Audio("/sounds/kitchen-alert.mp3");
    audio.volume = 0.5;
    audio.play().catch((err) => {
      console.warn("Failed to play sound:", err);
    });
  } catch (error) {
    console.warn("Audio not supported:", error);
  }
};

interface UseKitchenSocketOptions {
  onTicketCreated?: (data: any) => void;
  onItemReady?: (data: any) => void;
  onOrderReady?: (data: any) => void;
  onAutoServed?: (data: any) => void;
  enableSound?: boolean;
  enableVisualAlert?: boolean;
  enablePrint?: boolean;
}

/**
 * Kitchen Socket Hook
 *
 * Handles:
 * - Auto join/leave KITCHEN room
 * - Listen to kitchen events
 * - Sound & visual alerts
 * - Auto-print receipts (fetch from API for complete data)
 */
export function useKitchenSocket(options: UseKitchenSocketOptions = {}) {
  const [hasNewTicket, setHasNewTicket] = useState(false);
  const [lastTicketId, setLastTicketId] = useState<number | null>(null);

  const {
    enableSound = true,
    enableVisualAlert = true,
    enablePrint = true,
    onTicketCreated,
    onItemReady,
    onOrderReady,
    onAutoServed,
  } = options;

  // Print queue hook
  const { print, isEnabled: isPrinterEnabled } = usePrintQueue({
    autoEnable: true,
  });

  // ===============================================
  // EVENT HANDLERS
  // ===============================================

  const handleTicketCreated = async (data: any) => {
    console.log("🍳 New kitchen ticket (socket event):", data);

    // Sound alert
    if (enableSound) {
      playKitchenAlert();
    }

    // Visual alert
    if (enableVisualAlert) {
      setHasNewTicket(true);
      setLastTicketId(data.orderId);
      setTimeout(() => {
        setHasNewTicket(false);
        setLastTicketId(null);
      }, 3000);
    }

    // Toast notification
    toast.info(`New Order: Table ${data.tableLabels?.join(", ") || "N/A"}`, {
      duration: 4000,
      icon: "🍳",
    });

    // Print receipt (fetch complete data from API)
    if (enablePrint && isPrinterEnabled) {
      try {
        console.log("📄 Fetching complete ticket data for printing...");

        // ALWAYS fetch from API for complete, fresh data
        const ticket = await kitchenApi.getTicketByOrderId(data.orderId);

        console.log("📄 Ticket fetched successfully:", {
          orderId: ticket.orderId,
          itemCount: ticket.orderItems?.length || 0,
        });

        // Build receipt data
        const receiptData: KitchenReceiptData = {
          ticketId: ticket.id || `T-${ticket.orderId}`,
          orderId: ticket.orderId,
          tableLabels: ticket.tableLabels || [],
          customerName: ticket.customerName,
          orderItems: ticket.orderItems || [],
          notes: ticket.notes,
          timestamp: ticket.createdAt ? new Date(ticket.createdAt) : new Date(),
        };

        // Queue for printing
        print(receiptData);

        console.log("✅ Receipt queued for printing");
      } catch (error) {
        console.error("❌ Failed to fetch ticket for printing:", error);

        toast.error("Print failed", {
          description: "Could not fetch ticket data",
          duration: 3000,
        });
      }
    }

    // Custom handler
    onTicketCreated?.(data);
  };

  const handleItemReady = (data: any) => {
    console.log("✅ Item ready:", data);

    toast.success(`${data.menuItemName} is ready!`, {
      duration: 2000,
    });

    onItemReady?.(data);
  };

  const handleOrderReady = (data: any) => {
    console.log("🍽️ Order ready for serving:", data);

    toast.success(`Order #${data.orderId} ready for serving!`, {
      duration: 3000,
      icon: "🍽️",
    });

    onOrderReady?.(data);
  };

  const handleAutoServed = (data: any) => {
    console.log("⏰ Order auto-served:", data);

    toast.info(
      `Order #${data.orderId} auto-served after ${data.delayMinutes} minutes`,
      { duration: 3000 }
    );

    onAutoServed?.(data);
  };

  // ===============================================
  // USE BASE SOCKET HOOK
  // ===============================================

  const { isConnected } = useBaseSocket({
    rooms: SocketRoom.KITCHEN,

    eventHandlers: {
      [SocketEvent.KITCHEN_TICKET_CREATED]: handleTicketCreated,
      [SocketEvent.ORDER_ITEM_READY]: handleItemReady,
      [SocketEvent.ORDER_READY_FOR_SERVING]: handleOrderReady,
      [SocketEvent.ORDER_AUTO_SERVED]: handleAutoServed,
    },

    queryKeysToInvalidate: [
      ["kitchen"], // Invalidate all kitchen queries
    ],

    // Re-run effect if these deps change
    deps: [enableSound, enableVisualAlert, enablePrint, isPrinterEnabled],
  });

  return {
    hasNewTicket,
    isConnected,
    lastTicketId,
    isPrinterEnabled,
  };
}
