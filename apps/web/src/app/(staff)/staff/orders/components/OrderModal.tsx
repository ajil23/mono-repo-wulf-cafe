"use client";

import { useEffect } from "react";
import { X, Users, Calendar, Clock } from "lucide-react";
import { createPortal } from "react-dom";
import { Order, OrderStatus } from "@wulfcafe/shared";
import { formatDateTime } from "@/lib/utils/format";

interface OrderModalProps {
  order: Order;
  onClose: () => void;
}

export default function OrderModal({ order, onClose }: OrderModalProps) {
  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  // ESC key handler
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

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

  const getItemStatusColor = (status: string) => {
    switch (status) {
      case "PENDING":
        return "bg-gray-100 text-gray-800";
      case "PREPARING":
        return "bg-yellow-100 text-yellow-800";
      case "READY":
        return "bg-blue-100 text-blue-800";
      case "COMPLETED":
        return "bg-green-100 text-green-800";
      case "SERVED":
        return "bg-purple-100 text-purple-800";
      case "CANCELED":
        return "bg-red-100 text-red-800";
      default:
        return "";
    }
  };

  const getStatusMessage = (status: OrderStatus) => {
    const messages: Record<OrderStatus, string> = {
      PENDING: "Order is waiting for payment confirmation",
      PENDING_ARRIVAL: "Order is waiting for customer arrival",
      PREPARING: "Order is being prepared in the kitchen",
      READY: "Order is ready for serving",
      COMPLETED: "Order preparation is completed",
      SERVED: "Order has been served to customer",
      CANCELED: "Order has been canceled",
    };
    return messages[status] || `Order status: ${status}`;
  };

  const tableInfo = order.tableIds ? `Table ${order.tableIds}` : "Reservation";

  const modalContent = (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal Container - Responsive */}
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
            <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
          </div>

          {/* Modal Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between rounded-t-3xl md:rounded-t-2xl z-10">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Order #{order.id}
              </h2>
              <span
                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold capitalize border ${getStatusColor(
                  order.status
                )}`}
              >
                {order.status.replace("_", " ").toLowerCase()}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Content - Scrollable */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Order Information */}
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-900 text-lg">
                Order Information
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2 text-gray-700">
                  <Users className="w-5 h-5 text-gray-500" />
                  <div>
                    <div className="font-medium">Customer</div>
                    <div>{order.customerName || "Guest"}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-gray-700">
                  <Calendar className="w-5 h-5 text-gray-500" />
                  <div>
                    <div className="font-medium">Order Time</div>
                    <div>{formatDateTime(order.createdAt)}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-gray-700">
                  <Users className="w-5 h-5 text-gray-500" />
                  <div>
                    <div className="font-medium">Table/Source</div>
                    <div>{tableInfo}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-gray-700">
                  <Clock className="w-5 h-5 text-gray-500" />
                  <div>
                    <div className="font-medium">Source</div>
                    <div>
                      {order.source === "QR_SCAN"
                        ? "QR Scan"
                        : order.source === "WALK_IN"
                        ? "Walk-In"
                        : "Reservation"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Items */}
            <div className="space-y-3">
              <h3 className="font-semibold text-gray-900 text-lg">
                Order Items
              </h3>
              <div className="space-y-3">
                {order.orderItems?.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        Menu Item #{item.menuItemId}
                      </div>
                      <div className="text-sm text-gray-600">
                        {item.qty} x Rp{" "}
                        {Number(item.unitPrice).toLocaleString("id-ID")}
                      </div>
                      {item.note && (
                        <div className="text-xs text-gray-500 mt-1">
                          Note: {item.note}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${getItemStatusColor(
                          item.status
                        )}`}
                      >
                        {item.status.replace("_", " ").toLowerCase()}
                      </span>
                      <div className="text-sm font-semibold text-gray-900">
                        Rp {Number(item.totalPrice).toLocaleString("id-ID")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between items-center text-lg font-bold text-gray-900">
                <span>Total Amount:</span>
                <span className="text-orange-700">
                  Rp {Number(order.totalAmount).toLocaleString("id-ID")}
                </span>
              </div>
            </div>

            {/* Status Info */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-4 h-4 rounded-full ${getStatusDotColor(
                    order.status
                  )}`}
                ></div>
                <div>
                  <p className="font-semibold text-gray-900">
                    Current Order Status
                  </p>
                  <p className="text-sm text-gray-600">
                    {getStatusMessage(order.status)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : null;
}
