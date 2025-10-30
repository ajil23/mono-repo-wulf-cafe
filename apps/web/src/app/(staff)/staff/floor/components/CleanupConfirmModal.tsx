"use client";

import { useEffect } from "react";
import { X, Sparkles, AlertTriangle, XCircle } from "lucide-react";
import { createPortal } from "react-dom";
import type { CafeTable } from "@wulfcafe/shared";

interface CleanupConfirmModalProps {
  isOpen: boolean;
  table: CafeTable | null;
  allTables?: CafeTable[];
  onConfirm: (tableIds: number[]) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

/**
 * UPDATED: Only get SERVED/COMPLETED orders (safe to cleanup)
 * Excludes PENDING/PREPARING/READY
 */
const getCleanableOrder = (table: CafeTable) => {
  const activeOrder = table.activeOrder;

  // No active order = safe
  if (!activeOrder) return null;

  // Only SERVED/COMPLETED are cleanable
  if (activeOrder.status === "SERVED" || activeOrder.status === "COMPLETED") {
    return activeOrder;
  }

  return null;
};

/**
 * NEW: Check if table has non-cleanable orders
 */
const hasActiveNonCleanableOrders = (table: CafeTable): boolean => {
  const activeOrder = table.activeOrder;
  if (!activeOrder) return false;

  // PENDING, PREPARING, READY are NOT cleanable
  return ["PENDING", "PREPARING", "READY"].includes(activeOrder.status);
};

/**
 * NEW: Check guest sessions
 */
const hasActiveGuestSessions = (table: CafeTable): boolean => {
  return (table.activeGuestSessions?.length || 0) > 0;
};

/**
 * Group tables by their cleanable order
 */
function getRelatedTables(
  selectedTable: CafeTable,
  allTables: CafeTable[]
): CafeTable[] {
  const cleanableOrder = getCleanableOrder(selectedTable);

  if (!cleanableOrder) {
    return [selectedTable];
  }

  const { source, id: orderId } = cleanableOrder;

  // Single table for QR_SCAN
  if (source === "QR_SCAN") {
    return [selectedTable];
  }

  // Group by reservationId for RESERVATION
  if (source === "RESERVATION") {
    const reservationId = selectedTable.reservation?.[0]?.reservationId;
    if (!reservationId) return [selectedTable];

    return allTables.filter((table) => {
      const tableReservationId = table.reservation?.[0]?.reservationId;
      return tableReservationId === reservationId;
    });
  }

  // Group by orderId for WALK_IN
  if (source === "WALK_IN") {
    return allTables.filter((table) => {
      const tableCleanableOrder = getCleanableOrder(table);
      return (
        tableCleanableOrder &&
        tableCleanableOrder.id === orderId &&
        tableCleanableOrder.source === "WALK_IN"
      );
    });
  }

  return [selectedTable];
}

export function CleanupConfirmModal({
  isOpen,
  table,
  allTables,
  onConfirm,
  onCancel,
  isLoading,
}: CleanupConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) {
        onCancel();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, isLoading, onCancel]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen || !table) return null;

  // NEW: Check for blocking conditions
  const hasNonCleanableOrders = hasActiveNonCleanableOrders(table);
  const hasGuestSessions = hasActiveGuestSessions(table);
  const isBlocked = hasNonCleanableOrders;

  // Get related tables
  const relatedTables = allTables
    ? getRelatedTables(table, allTables)
    : [table];

  const tableIds = relatedTables.map((t) => t.id);
  const isMultiple = relatedTables.length > 1;

  const cleanableOrder = getCleanableOrder(table);
  const orderSource = cleanableOrder?.source;

  const handleConfirm = () => {
    if (isBlocked) return; // Safety check
    onConfirm(tableIds);
  };

  const modalContent = (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={!isLoading ? onCancel : undefined}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="
            bg-white rounded-2xl shadow-2xl 
            w-full max-w-md
            animate-in zoom-in-95 duration-200
          "
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-6 border-b border-zinc-200">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    isBlocked ? "bg-red-100" : "bg-amber-100"
                  }`}
                >
                  {isBlocked ? (
                    <XCircle className="w-6 h-6 text-red-700" />
                  ) : (
                    <Sparkles className="w-6 h-6 text-amber-700" />
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-zinc-900">
                    {isBlocked ? "Cannot Cleanup" : "Cleanup Table"}
                    {!isBlocked && isMultiple ? "s" : ""}
                  </h2>
                  <p className="text-sm text-zinc-600 mt-1">
                    {isBlocked
                      ? "Active orders in progress"
                      : "Confirm cleanup action"}
                  </p>
                </div>
              </div>
              {!isLoading && (
                <button
                  onClick={onCancel}
                  className="text-zinc-400 hover:text-zinc-600 transition-colors"
                  aria-label="Close"
                >
                  <X className="w-6 h-6" />
                </button>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4">
            {/* NEW: Blocking Warning */}
            {isBlocked && (
              <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
                <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm flex-1">
                  <p className="font-semibold text-red-900 mb-1">
                    Cannot Clean This Table
                  </p>
                  <p className="text-red-700">
                    This table has active orders in progress (
                    <span className="font-semibold">
                      {table.activeOrder?.status}
                    </span>
                    ). Please wait for orders to be served or completed before
                    cleaning.
                  </p>
                </div>
              </div>
            )}

            {/* NEW: Guest Session Warning (Info only) */}
            {!isBlocked && hasGuestSessions && (
              <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm flex-1">
                  <p className="font-semibold text-blue-900 mb-1">
                    Active Customer Sessions
                  </p>
                  <p className="text-blue-700">
                    {table.activeGuestSessions?.length || 0} customer(s)
                    currently at this table. Cleanup will clear their browsing
                    sessions.
                  </p>
                </div>
              </div>
            )}

            {/* Single Table */}
            {!isMultiple && (
              <div className="bg-zinc-50 rounded-lg p-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-zinc-900 mb-1">
                    {table.label}
                  </p>
                  <p className="text-sm text-zinc-600">
                    {table.seats} seats • {table.status}
                  </p>
                  {orderSource && (
                    <p className="text-xs text-zinc-500 mt-1">
                      Source: {orderSource.replace("_", " ")}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Multiple Tables */}
            {isMultiple && !isBlocked && (
              <>
                <div className="flex items-start gap-2 p-3 bg-purple-50 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-purple-900">
                      {orderSource === "RESERVATION"
                        ? "Reservation Group"
                        : "Walk-in Group"}
                    </p>
                    <p className="text-purple-700 mt-1">
                      This will clean up all {relatedTables.length} tables in
                      this{" "}
                      {orderSource === "RESERVATION"
                        ? "reservation"
                        : "walk-in order"}
                      .
                    </p>
                  </div>
                </div>

                <div className="bg-zinc-50 rounded-lg p-4">
                  <p className="text-sm font-semibold text-zinc-700 mb-2">
                    Tables to clean:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {relatedTables.map((t) => (
                      <span
                        key={t.id}
                        className="px-3 py-1.5 bg-white rounded-lg border border-zinc-200 font-semibold text-zinc-900"
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            {!isBlocked && (
              <p className="text-sm text-zinc-600 text-center">
                Are you sure you want to proceed with cleanup?
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="p-6 bg-zinc-50 rounded-b-2xl flex gap-3">
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="
                flex-1 px-4 py-3 rounded-lg font-semibold
                bg-white border border-zinc-300
                text-zinc-700 hover:bg-zinc-50
                transition-colors
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              {isBlocked ? "Close" : "Cancel"}
            </button>
            {!isBlocked && (
              <button
                onClick={handleConfirm}
                disabled={isLoading}
                className="
                  flex-1 px-4 py-3 rounded-lg font-semibold
                  bg-amber-700 hover:bg-amber-800
                  text-white
                  transition-colors
                  disabled:opacity-50 disabled:cursor-not-allowed
                  flex items-center justify-center gap-2
                "
              >
                {isLoading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Cleaning...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Confirm Cleanup</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : null;
}
