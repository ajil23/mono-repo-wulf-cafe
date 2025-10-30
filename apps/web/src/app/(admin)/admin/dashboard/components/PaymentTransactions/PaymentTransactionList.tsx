"use client";

import { CreditCard, Calendar, DollarSign } from "lucide-react";
import { Payment, PaymentStatus } from "@wulfcafe/shared";
import { Pagination } from "../shared/Pagination";

interface PaymentTransactionListProps {
  payments: Payment[];
  // ✅ Server-side pagination props
  totalPages?: number;
  currentPage?: number;
  totalItems?: number;
  itemsPerPage?: number;
  onPageChange?: (page: number) => void;
}

export function PaymentTransactionList({
  payments,
  totalPages,
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
}: PaymentTransactionListProps) {
  const formatCurrency = (amount: number | string) => {
    const numAmount = typeof amount === "string" ? parseFloat(amount) : amount;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(numAmount);
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusColor = (status: PaymentStatus) => {
    const colors = {
      PENDING: "bg-yellow-100 text-yellow-800",
      SUCCESS: "bg-green-100 text-green-800",
      FAILED: "bg-red-100 text-red-800",
      REFUNDED: "bg-gray-100 text-gray-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getMethodColor = (method: string) => {
    const colors = {
      CASH: "bg-blue-100 text-blue-800",
      QRIS: "bg-purple-100 text-purple-800",
      GATEWAY: "bg-indigo-100 text-indigo-800",
    };
    return colors[method as keyof typeof colors] || "bg-gray-100 text-gray-800";
  };

  if (payments.length === 0) {
    return (
      <div className="text-center py-16">
        <CreditCard className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600">No payment transactions yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden border border-gray-200 rounded-lg">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Payment ID
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Order ID
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Method
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Amount
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Status
              </th>
              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {payments.map((payment) => (
              <tr
                key={payment.id}
                className="hover:bg-gray-50 transition-colors"
              >
                <td className="py-4 px-4">
                  <p className="font-medium text-gray-900">#{payment.id}</p>
                  {payment.gatewayRef && (
                    <p className="text-xs text-gray-500 font-mono">
                      {payment.gatewayRef.substring(0, 12)}...
                    </p>
                  )}
                </td>
                <td className="py-4 px-4">
                  {payment.orderId ? (
                    <span className="text-sm font-medium text-gray-900">
                      Order #{payment.orderId}
                    </span>
                  ) : payment.reservationId ? (
                    <span className="text-sm font-medium text-gray-900">
                      Reservation #{payment.reservationId}
                    </span>
                  ) : (
                    <span className="text-sm text-gray-400">-</span>
                  )}
                </td>
                <td className="py-4 px-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getMethodColor(
                      payment.method
                    )}`}
                  >
                    {payment.method}
                  </span>
                </td>
                <td className="py-4 px-4">
                  <div className="flex items-center gap-1">
                    <DollarSign className="w-4 h-4 text-gray-500" />
                    <span className="text-sm font-bold text-gray-900">
                      {formatCurrency(payment.amount)}
                    </span>
                  </div>
                </td>
                <td className="py-4 px-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                      payment.status
                    )}`}
                  >
                    {payment.status}
                  </span>
                </td>
                <td className="py-4 px-4">
                  <div className="flex items-center gap-1 text-sm text-gray-600">
                    <Calendar className="w-4 h-4" />
                    <span>{formatDateTime(payment.createdAt)}</span>
                  </div>
                  {payment.paidAt && (
                    <p className="text-xs text-green-600 mt-1">
                      Paid: {formatDateTime(payment.paidAt)}
                    </p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ✅ Server-side Pagination */}
      {totalPages && totalPages > 1 && onPageChange && (
        <Pagination
          currentPage={currentPage || 1}
          totalPages={totalPages}
          totalItems={totalItems || 0}
          itemsPerPage={itemsPerPage || 10}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
