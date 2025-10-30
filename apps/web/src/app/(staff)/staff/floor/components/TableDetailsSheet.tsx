"use client";

import { useEffect } from "react";
import { X, Users, Clock, ShoppingBag, Calendar, Sparkles } from "lucide-react";
import { createPortal } from "react-dom";
import { formatCurrency } from "@/lib/utils/format";
import {
  getTableStatusColor,
  isReservationTable,
  canCleanupTable,
  getOccupiedDuration,
  formatDuration,
} from "@/lib/utils/table";
import type { CafeTable } from "@wulfcafe/shared";

interface TableDetailsSheetProps {
  isOpen: boolean;
  table: CafeTable | null;
  onClose: () => void;
  onCleanup: (table: CafeTable) => void;
}

export function TableDetailsSheet({
  isOpen,
  table,
  onClose,
  onCleanup,
}: TableDetailsSheetProps) {
  // Body scroll lock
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

  // ESC key handler
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen || !table) return null;

  const statusColor = getTableStatusColor(table.status);
  const isReservation = isReservationTable(table);
  const canCleanup = canCleanupTable(table);
  const occupiedDuration = getOccupiedDuration(table);
  const reservationInfo = isReservation && table.reservation?.[0]?.reservation;

  const sheetContent = (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Sheet Container - Responsive */}
      <div
        className="
          fixed z-50
          
          /* Mobile: Bottom Sheet */
          bottom-0 left-0 right-0
          md:inset-0 md:flex md:items-center md:justify-center
          
          animate-in slide-in-from-bottom md:fade-in duration-300
        "
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="
            bg-white
            
            /* Mobile: Rounded top, full width */
            rounded-t-3xl md:rounded-2xl
            w-full md:max-w-2xl
            
            /* Height constraints */
            max-h-[85vh] md:max-h-[90vh]
            
            flex flex-col
            shadow-2xl
          "
          onClick={(e) => e.stopPropagation()}
        >
          {/* Handle Bar (Mobile only) */}
          <div className="flex justify-center pt-3 pb-2 md:hidden">
            <div className="w-12 h-1.5 bg-zinc-300 rounded-full" />
          </div>

          {/* Header */}
          <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-zinc-900">
                {table.label}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor.bg} ${statusColor.text}`}
                >
                  {statusColor.label}
                </span>
                {isReservation && (
                  <span className="text-xs font-semibold px-2 py-1 rounded-full bg-purple-100 text-purple-700">
                    Group
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-zinc-500 hover:text-zinc-700 p-2 hover:bg-zinc-100 rounded-lg transition-colors"
              aria-label="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Content - Scrollable */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-4">
              {/* Basic Info */}
              <div className="bg-zinc-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-zinc-600" />
                  <div>
                    <p className="text-sm text-zinc-600">Capacity</p>
                    <p className="font-semibold text-zinc-900">
                      {table.seats} seats
                    </p>
                  </div>
                </div>

                {occupiedDuration !== null && occupiedDuration > 0 && (
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-zinc-600" />
                    <div>
                      <p className="text-sm text-zinc-600">Occupied for</p>
                      <p className="font-semibold text-zinc-900">
                        {formatDuration(occupiedDuration)}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-zinc-600" />
                  <div>
                    <p className="text-sm text-zinc-600">Last updated</p>
                    <p className="font-semibold text-zinc-900">
                      {new Date(table.updatedAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Active Orders Info */}
              {(() => {
                const activeOrders =
                  table.recentOrders?.filter(
                    (order) => !["COMPLETED", "CANCELED"].includes(order.status)
                  ) || [];

                if (activeOrders.length === 0) return null;

                return (
                  <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <ShoppingBag className="w-5 h-5 text-amber-700" />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-amber-900 mb-2">
                          Active Orders ({activeOrders.length})
                        </p>
                        <div className="space-y-2">
                          {activeOrders.map((order) => (
                            <div
                              key={order.id}
                              className="bg-white rounded-lg p-2 border border-amber-100"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-amber-900">
                                  Order #{order.id}
                                </span>
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    order.status === "SERVED"
                                      ? "bg-green-100 text-green-700"
                                      : "bg-amber-100 text-amber-700"
                                  }`}
                                >
                                  {order.status}
                                </span>
                              </div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-xs text-amber-700">
                                  {order.itemsCount} items
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Reservation Info */}
              {isReservation &&
                reservationInfo &&
                reservationInfo.status !== "COMPLETED" && (
                  <div className="bg-purple-50 rounded-xl p-4 border border-purple-200">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Users className="w-5 h-5 text-purple-700" />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-purple-900 mb-1">
                          Reservation
                        </p>
                        <div className="space-y-1">
                          <p className="text-sm text-purple-800">
                            Customer:{" "}
                            <span className="font-bold">
                              {reservationInfo.customerName}
                            </span>
                          </p>
                          <p className="text-sm text-purple-700">
                            Status: {reservationInfo.status}
                          </p>
                          <p className="text-xs text-purple-600">
                            {new Date(reservationInfo.startTime).toLocaleString(
                              "id-ID",
                              {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                            {reservationInfo.endTime &&
                              ` - ${new Date(
                                reservationInfo.endTime
                              ).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* Footer - Cleanup Button */}
          {canCleanup && (
            <div className="p-6 bg-white border-t border-zinc-200">
              <button
                onClick={() => {
                  onClose();
                  onCleanup(table);
                }}
                className="
                  w-full bg-amber-700 hover:bg-amber-800 
                  text-white font-bold py-4 rounded-xl
                  transition-all duration-200
                  flex items-center justify-center gap-2
                  active:scale-95 shadow-lg
                "
              >
                <Sparkles className="w-5 h-5" />
                <span>Clean Table</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(sheetContent, document.body)
    : null;
}
