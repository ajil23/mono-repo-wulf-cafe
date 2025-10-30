"use client";

import { useState, useEffect, useCallback } from "react";
import {
  printQueue,
  type PrintJob,
  type KitchenReceiptData,
} from "./PrintQueue";
import { toast } from "sonner";

const PRINTER_ENABLED_KEY = "kitchen_printer_enabled";
const PRINTER_TEST_MODE_KEY = "kitchen_printer_test_mode";

interface UsePrintQueueOptions {
  /**
   * Auto-enable print on mount if previously enabled
   */
  autoEnable?: boolean;
}

/**
 * React Hook for Print Queue Management
 *
 * Features:
 * - Enable/disable printer per device
 * - Print queue status
 * - Manual print trigger
 * - Test print
 */
export function usePrintQueue(options: UsePrintQueueOptions = {}) {
  const { autoEnable = true } = options;

  const [isEnabled, setIsEnabled] = useState<boolean>(false);
  const [isTestMode, setIsTestMode] = useState<boolean>(false);
  const [queue, setQueue] = useState<PrintJob[]>([]);

  // Load printer settings from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;

    const enabled = localStorage.getItem(PRINTER_ENABLED_KEY) === "true";
    const testMode = localStorage.getItem(PRINTER_TEST_MODE_KEY) === "true";

    if (autoEnable && enabled) {
      setIsEnabled(true);
    }

    setIsTestMode(testMode);

    // Listen for printer status changes from other components
    const handlePrinterStatusChange = (event: CustomEvent) => {
      console.log(
        "[Printer] Status changed from another component:",
        event.detail
      );
      setIsEnabled(event.detail.enabled);
    };

    window.addEventListener(
      "printer-status-changed",
      handlePrinterStatusChange as EventListener
    );

    return () => {
      window.removeEventListener(
        "printer-status-changed",
        handlePrinterStatusChange as EventListener
      );
    };
  }, [autoEnable]);

  // Subscribe to queue changes
  useEffect(() => {
    const unsubscribe = printQueue.subscribe((jobs) => {
      setQueue(jobs);
    });

    return unsubscribe;
  }, []);

  /**
   * Enable auto-print for this device
   */
  const enablePrinter = useCallback(() => {
    if (typeof window === "undefined") return;

    localStorage.setItem(PRINTER_ENABLED_KEY, "true");
    setIsEnabled(true);

    // Dispatch custom event to notify other components
    window.dispatchEvent(
      new CustomEvent("printer-status-changed", {
        detail: { enabled: true },
      })
    );

    toast.success("Auto-print enabled", {
      description: "Kitchen receipts will print automatically",
      duration: 3000,
    });

    console.log("[Printer] Auto-print enabled");
  }, []);

  /**
   * Disable auto-print for this device
   */
  const disablePrinter = useCallback(() => {
    if (typeof window === "undefined") return;

    localStorage.setItem(PRINTER_ENABLED_KEY, "false");
    setIsEnabled(false);

    // Dispatch custom event to notify other components
    window.dispatchEvent(
      new CustomEvent("printer-status-changed", {
        detail: { enabled: false },
      })
    );

    toast.info("Auto-print disabled", {
      description: "Kitchen receipts will not print",
      duration: 3000,
    });

    console.log("[Printer] Auto-print disabled");
  }, []);

  /**
   * Toggle printer on/off
   */
  const togglePrinter = useCallback(() => {
    if (isEnabled) {
      disablePrinter();
    } else {
      enablePrinter();
    }
  }, [isEnabled, enablePrinter, disablePrinter]);

  /**
   * Enable test mode (show toast instead of printing)
   */
  const enableTestMode = useCallback(() => {
    if (typeof window === "undefined") return;

    localStorage.setItem(PRINTER_TEST_MODE_KEY, "true");
    setIsTestMode(true);

    toast.info("Test mode enabled", {
      description: "Receipts will show as toast notifications",
      duration: 3000,
    });
  }, []);

  /**
   * Disable test mode
   */
  const disableTestMode = useCallback(() => {
    if (typeof window === "undefined") return;

    localStorage.setItem(PRINTER_TEST_MODE_KEY, "false");
    setIsTestMode(false);

    toast.info("Test mode disabled", {
      description: "Receipts will be printed normally",
      duration: 3000,
    });
  }, []);

  /**
   * Print receipt (respects enabled/test mode settings)
   */
  const print = useCallback(
    (receiptData: KitchenReceiptData) => {
      // Check if printer enabled
      if (!isEnabled) {
        console.log("[Printer] Print skipped - printer not enabled");
        return null;
      }

      // Test mode - just show toast
      if (isTestMode) {
        toast.info("Test Print", {
          description: `Order #${
            receiptData.orderId
          } - Table ${receiptData.tableLabels.join(", ")}`,
          duration: 3000,
        });
        console.log("[Printer] Test mode - receipt:", receiptData);
        return null;
      }

      // Real print - add to queue
      try {
        const jobId = printQueue.enqueue(receiptData);

        console.log("[Printer] Receipt queued:", jobId);

        // Show toast notification
        toast.success("Receipt sent to printer", {
          description: `Order #${receiptData.orderId}`,
          duration: 2000,
        });

        return jobId;
      } catch (error) {
        console.error("[Printer] Failed to queue receipt:", error);

        toast.error("Print failed", {
          description: error instanceof Error ? error.message : "Unknown error",
          duration: 4000,
        });

        return null;
      }
    },
    [isEnabled, isTestMode]
  );

  /**
   * Test print with sample data
   */
  const testPrint = useCallback(() => {
    const sampleReceipt: KitchenReceiptData = {
      ticketId: `TEST-${Date.now()}`,
      orderId: 99999,
      tableLabels: ["TEST"],
      customerName: "Test Customer",
      orderItems: [
        {
          menuItemName: "Nasi Goreng Special",
          qty: 2,
          notes: "Extra pedas",
          ingredients: [
            { ingredientName: "Nasi", qty: 200 },
            { ingredientName: "Telur", qty: 2 },
            { ingredientName: "Bawang", qty: 50 },
          ],
        },
        {
          menuItemName: "Es Teh Manis",
          qty: 1,
        },
      ],
      notes: "Test print - please ignore",
      timestamp: new Date(),
    };

    const jobId = print(sampleReceipt);

    if (jobId) {
      toast.info("Test receipt sent", {
        description: "Check your printer",
        duration: 3000,
      });
    }
  }, [print]);

  /**
   * Clear completed jobs from queue
   */
  const clearCompleted = useCallback(() => {
    printQueue.clearCompleted();
    toast.success("Completed jobs cleared");
  }, []);

  /**
   * Get queue status
   */
  const getStatus = useCallback(() => {
    return printQueue.getStatus();
  }, []);

  return {
    // Settings
    isEnabled,
    isTestMode,
    enablePrinter,
    disablePrinter,
    togglePrinter,
    enableTestMode,
    disableTestMode,

    // Print actions
    print,
    testPrint,

    // Queue management
    queue,
    clearCompleted,
    getStatus,
  };
}
