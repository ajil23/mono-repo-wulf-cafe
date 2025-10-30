"use client";

import {
  User,
  Table,
  Clock,
  Timer,
  UtensilsCrossed,
  CalendarCheck,
  StickyNote,
} from "lucide-react";
import type { KitchenOrderItem, KitchenTicket } from "@wulfcafe/shared";
import { OrderTimeline } from "./OrderTimeline";

interface OrderDetailsProps {
  ticket: KitchenTicket;
  currentTime: Date;
  onMarkItemReady: (orderItemId: number) => void;
  isMarkingReady: boolean;
}

export function OrderDetails({
  ticket,
  currentTime,
  onMarkItemReady,
  isMarkingReady,
}: OrderDetailsProps) {
  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const getCurrentProcessingTime = () => {
    const orderTime = new Date(ticket.createdAt);
    const allCompleted = ticket.orderItems.every((item) => item.completedAt);

    if (allCompleted) {
      const latestCompletedAt = ticket.orderItems
        .map((item) => new Date(item.completedAt!))
        .sort((a, b) => b.getTime() - a.getTime())[0];
      const diffMs = latestCompletedAt.getTime() - orderTime.getTime();
      return Math.floor(diffMs / 60000);
    }

    const diffMs = currentTime.getTime() - orderTime.getTime();
    return Math.floor(diffMs / 60000);
  };

  const getItemCurrentProcessingTime = (item: KitchenOrderItem) => {
    const orderTime = new Date(ticket.createdAt);

    if (item.completedAt) {
      const startTime = item.startedAt ? new Date(item.startedAt) : orderTime;
      const stopTime = new Date(item.completedAt);
      const diffMs = stopTime.getTime() - startTime.getTime();
      return Math.floor(diffMs / 60000);
    }

    if (item.startedAt) {
      const startTime = new Date(item.startedAt);
      const diffMs = currentTime.getTime() - startTime.getTime();
      return Math.floor(diffMs / 60000);
    }

    const diffMs = currentTime.getTime() - orderTime.getTime();
    return Math.floor(diffMs / 60000);
  };

  const getTableLabel = () => {
    if (ticket.displayTableLabel) {
      return ticket.displayTableLabel;
    }

    if (ticket.tableLabels) {
      if (Array.isArray(ticket.tableLabels) && ticket.tableLabels.length > 0) {
        return ticket.tableLabels.join(", ");
      }
      if (typeof ticket.tableLabels === "string") {
        return ticket.tableLabels;
      }
    }

    return "N/A";
  };

  const getTotalEstimatedTime = () => {
    return ticket.orderItems.reduce((acc, item) => {
      return acc + (item.estimatedMinutes || 0) * (item.qty || 1);
    }, 0);
  };

  return (
    <div className="p-4 lg:p-6">
      {/* Order Header */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E3E3E3] mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-[#313131] mb-2">
              {ticket.id}
            </h2>
          </div>
        </div>

        {/* Customer Info */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-[#5A5A5A] mb-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4" />
            {ticket.customerName || "Guest"}
          </div>
          <div className="flex items-center gap-2">
            <Table className="w-4 h-4" />
            Meja {getTableLabel()}
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            {formatTime(ticket.createdAt)}
          </div>
          {ticket.source === "RESERVATION" && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium">
              <CalendarCheck className="w-3 h-3" />
              Booking
            </div>
          )}
          {ticket.source === "QR_SCAN" && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium">
              <UtensilsCrossed className="w-3 h-3" />
              Dine-in
            </div>
          )}
          <div className="font-semibold text-[#313131]">
            {getCurrentProcessingTime()} menit / est: {getTotalEstimatedTime()}m
          </div>
        </div>

        {/* Order Notes */}
        {ticket.notes && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
            <div className="flex items-start gap-2">
              <StickyNote className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-800 mb-1">
                  Catatan Pesanan:
                </p>
                <p className="text-sm text-amber-700">{ticket.notes}</p>
              </div>
            </div>
          </div>
        )}

        {/* Time Tracking */}
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Timer className="w-4 h-4 text-[#c17f54]" />
            <span className="font-semibold text-[#313131]">
              Waktu Pemrosesan Order
            </span>
          </div>
          <div className="text-sm">
            <div className="text-[#5A5A5A]">
              {ticket.status === "PREPARING" ? "Berjalan" : "Selesai"}
            </div>
            <div className="font-semibold text-[#313131]">
              {getCurrentProcessingTime()} menit
            </div>
          </div>
        </div>
      </div>

      {/* Order Items */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E3E3E3] mb-6">
        <h3 className="text-xl font-bold text-[#313131] mb-4">
          Detail Pesanan
        </h3>
        <div className="space-y-4">
          {ticket.orderItems.map((item) => (
            <div
              key={item.orderItemId}
              className="border border-gray-200 rounded-lg p-4"
            >
              {/* Item Header */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="font-semibold text-[#313131]">
                      {item.menuItemName}
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        item.status === "PREPARING"
                          ? "bg-yellow-100 text-yellow-800"
                          : item.status === "READY"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-green-100 text-green-800"
                      }`}
                    >
                      {item.status === "PREPARING"
                        ? "Preparing"
                        : item.status === "READY"
                        ? "Ready"
                        : "Served"}
                    </span>
                  </div>
                  <div className="text-sm text-[#5A5A5A] flex items-center gap-4">
                    <span>x{item.qty}</span>
                    <span className="flex items-center gap-1">
                      <Timer className="w-3 h-3" />
                      {getItemCurrentProcessingTime(item)}m
                      {item.estimatedMinutes && (
                        <span className="text-xs text-zinc-500">
                          (est: {item.estimatedMinutes}m × {item.qty} ={" "}
                          {item.estimatedMinutes * item.qty}m total)
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Item Notes */}
                  {item.notes && (
                    <div className="mt-2 bg-blue-50 border border-blue-200 rounded px-3 py-2">
                      <div className="flex items-start gap-2">
                        <StickyNote className="w-3 h-3 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="text-xs text-blue-700">
                          <span className="font-semibold">Catatan: </span>
                          {item.notes}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mark Ready Button */}
                {item.status === "PREPARING" && (
                  <button
                    onClick={() => onMarkItemReady(item.orderItemId)}
                    disabled={isMarkingReady}
                    className="bg-[#c17f54] text-white px-4 py-2 rounded-lg font-semibold hover:bg-[#a56a42] transition-colors text-sm disabled:opacity-50"
                  >
                    Tandai Siap
                  </button>
                )}
              </div>

              {/* Ingredients */}
              {item.ingredients && item.ingredients.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-semibold text-[#313131]">
                      Komposisi:
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.ingredients.map((ingredient, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-1.5 bg-white px-2 py-1 rounded border border-gray-200 text-xs"
                      >
                        <span className="text-gray-700">
                          {ingredient.ingredientName}
                        </span>
                        <span className="text-gray-400">•</span>
                        <span className="font-medium text-gray-900">
                          {ingredient.qty}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Order Timeline */}
      <OrderTimeline ticket={ticket} />
    </div>
  );
}
