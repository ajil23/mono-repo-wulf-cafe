"use client";

import {
  getTableStatusColor,
  isReservationTable,
  canCleanupTable,
  getOccupiedDuration,
  formatDuration,
} from "@/lib/utils/table";
import { Users, Clock, ShoppingBag, Sparkles } from "lucide-react";
import type { CafeTable } from "@wulfcafe/shared";
import { TableStatus } from "@wulfcafe/shared";

interface TableCardProps {
  table: CafeTable;
  onCleanup: (table: CafeTable) => void;
  onViewDetails?: (table: CafeTable) => void;
}

export function TableCard({ table, onCleanup, onViewDetails }: TableCardProps) {
  const statusColor = getTableStatusColor(table.status);
  const isReservation = isReservationTable(table);
  const canCleanup = canCleanupTable(table);
  const occupiedDuration = getOccupiedDuration(table);

  const reservationInfo = isReservation && table.reservation?.[0]?.reservation;
  const activeOrders =
    table.recentOrders?.filter(
      (order) => !["COMPLETED", "CANCELED"].includes(order.status)
    ) || [];
  const servedOrders = activeOrders.filter(
    (order) => order.status === "SERVED"
  );

  const hasActiveOrders = activeOrders.length > 0;
  const hasServedOrders = servedOrders.length > 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onViewDetails?.(table)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          onViewDetails?.(table);
        }
      }}
      className={`
        w-full text-left cursor-pointer
        relative bg-white rounded-xl p-4 sm:p-5 
        border-2 ${statusColor.border}
        shadow-sm hover:shadow-md 
        transition-all
        hover:scale-105
      `}
    >
      {/* Status Indicator Dot */}
      <div className="absolute top-3 right-3">
        <div
          className={`w-3 h-3 rounded-full ${statusColor.dot} animate-pulse`}
        />
      </div>

      {/* Table Label */}
      <div className="mb-3">
        <h3 className="text-2xl font-bold text-zinc-900">{table.label}</h3>
        <div className="flex items-center gap-2 mt-1">
          <span
            className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor.bg} ${statusColor.text}`}
          >
            {statusColor.label}
          </span>
          {isReservation && (
            <span className="text-xs font-semibold px-2 py-1 rounded-full bg-purple-100 text-purple-700 flex items-center gap-1">
              <Users className="w-3 h-3" />
              Group
            </span>
          )}
        </div>
      </div>

      {/* Table Info */}
      <div className="space-y-2 mb-4">
        {/* Seats */}
        <div className="flex items-center gap-2 text-sm text-zinc-600">
          <Users className="w-4 h-4" />
          <span>{table.seats} seats</span>
        </div>

        {/* Occupied Duration */}
        {occupiedDuration !== null && occupiedDuration > 0 && (
          <div className="flex items-center gap-2 text-sm text-zinc-600">
            <Clock className="w-4 h-4" />
            <span>{formatDuration(occupiedDuration)}</span>
          </div>
        )}

        {/*Active Orders Summary (Computed from recentOrders) */}
        {hasActiveOrders && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-sm">
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span className="font-semibold text-amber-700">
                {activeOrders.length} active{" "}
                {activeOrders.length > 1 ? "orders" : "order"}
              </span>
            </div>

            {/* Show served orders badge */}
            {hasServedOrders && (
              <div className="flex items-center gap-2 ml-6">
                <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
                  {servedOrders.length} ready for cleanup
                </span>
              </div>
            )}
          </div>
        )}

        {/* Reservation Info */}
        {isReservation &&
          reservationInfo &&
          reservationInfo.status !== "COMPLETED" && (
            <div className="text-sm text-zinc-700">
              <p className="font-medium">🎫 {reservationInfo.customerName}</p>
              <p className="text-xs text-zinc-500">
                {new Date(reservationInfo.startTime).toLocaleTimeString(
                  "id-ID",
                  { hour: "2-digit", minute: "2-digit" }
                )}
              </p>
            </div>
          )}
      </div>

      {/* Cleanup Button */}
      {canCleanup && (
        <button
          onClick={(e) => {
            e.stopPropagation(); // prevent triggering the parent click
            onCleanup(table);
          }}
          className="
            w-full bg-amber-700 hover:bg-amber-800 
            text-white font-semibold py-2.5 rounded-lg
            transition-all duration-200
            flex items-center justify-center gap-2
            active:scale-95
          "
        >
          <Sparkles className="w-4 h-4" />
          <span>Clean Table</span>
        </button>
      )}

      {/* Not Cleanable State */}
      {!canCleanup && table.status === TableStatus.AVAILABLE && (
        <div className="text-center text-sm text-zinc-400 py-2">
          ✓ Ready for customers
        </div>
      )}

      {!canCleanup && table.status === TableStatus.RESERVED && (
        <div className="text-center text-sm text-yellow-600 py-2 font-medium">
          ⏳ Reserved
        </div>
      )}
    </div>
  );
}
