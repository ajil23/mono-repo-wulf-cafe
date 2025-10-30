"use client";

import { Users, Clock, DollarSign } from "lucide-react";
import { Order, OrderStatus } from "@wulfcafe/shared";
import { formatTime } from "@/lib/utils/format";
import { formatDuration } from "@/lib/utils/table";

interface OrderCardProps {
  order: Order;
  onClick: () => void;
}

export default function OrderCard({ order, onClick }: OrderCardProps) {
  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case "PENDING":
        return "bg-gray-100 text-gray-800 border-gray-300";
      case "PREPARING":
        return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "READY":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "COMPLETED":
        return "bg-green-100 text-green-800 border-green-300";
      case "SERVED":
        return "bg-purple-100 text-purple-800 border-purple-300";
      case "CANCELED":
        return "bg-red-100 text-red-800 border-red-300";
      default:
        return "";
    }
  };

  const getStatusDotColor = (status: OrderStatus) => {
    switch (status) {
      case "PENDING":
        return "bg-gray-500";
      case "PREPARING":
        return "bg-yellow-500";
      case "READY":
        return "bg-blue-500";
      case "COMPLETED":
        return "bg-green-500";
      case "SERVED":
        return "bg-purple-500";
      case "CANCELED":
        return "bg-red-500";
      default:
        return "";
    }
  };

  const calculateDuration = (
    createdAt: string,
    updatedAt?: string,
    status?: OrderStatus
  ) => {
    const orderTime = new Date(createdAt);
    const endTime = ["COMPLETED", "SERVED", "CANCELED"].includes(status || "")
      ? new Date(updatedAt || createdAt)
      : new Date();

    const diffMs = endTime.getTime() - orderTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    return formatDuration(diffMins);
  };

  // Get table info for display
  const tableInfo =
    order.tableIds && order.tableIds.length
      ? `Table ${order.tableIds.join(", ")}`
      : order.source === "RESERVATION"
      ? "Reservation"
      : "N/A";

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-xl p-5 shadow-sm border border-gray-200 hover:shadow-md transition-all hover:scale-105 text-left w-full"
    >
      {/* Order Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Order #{order.id}</h3>
          <span
            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold capitalize border ${getStatusColor(
              order.status
            )}`}
          >
            {order.status.replace("_", " ").toLowerCase()}
          </span>
        </div>
        <div
          className={`w-3 h-3 rounded-full ${getStatusDotColor(order.status)}`}
        ></div>
      </div>

      {/* Order Info */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Users className="w-4 h-4" />
          <span>
            {order.customerName || "Guest"} • {tableInfo}
          </span>
        </div>

        {order.status !== "PENDING" && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Clock className="w-4 h-4" />
            <span>
              {calculateDuration(
                order.createdAt,
                order.updatedAt,
                order.status
              )}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 text-sm font-semibold text-orange-700">
          <span>Rp {Number(order.totalAmount).toLocaleString("id-ID")}</span>
        </div>

        <div className="text-xs text-gray-500">
          {order.orderItems?.length || 0} items • Ordered at{" "}
          {formatTime(order.createdAt)}
        </div>
      </div>
    </button>
  );
}
