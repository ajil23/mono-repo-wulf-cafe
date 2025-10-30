"use client";

import { TrendingUp, TrendingDown } from "lucide-react";
import { Pagination } from "../shared/Pagination";

interface StockTransactionListProps {
  transactions: any[];
  // ✅ Server-side pagination props
  totalPages?: number;
  currentPage?: number;
  totalItems?: number;
  itemsPerPage?: number;
  onPageChange?: (page: number) => void;
}

export function StockTransactionList({
  transactions,
  totalPages,
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
}: StockTransactionListProps) {
  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (transactions.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-600">No transactions yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {transactions.map((transaction) => {
          const isIncrease = transaction.change > 0;

          return (
            <div
              key={transaction.id}
              className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`p-2 rounded-lg ${
                    isIncrease ? "bg-green-100" : "bg-red-100"
                  }`}
                >
                  {isIncrease ? (
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-red-600" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {transaction.ingredient?.name || transaction.ingredientName}
                  </p>
                  <p className="text-sm text-gray-600">
                    {transaction.reason || "Stock adjustment"}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDateTime(transaction.createdAt)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p
                  className={`text-lg font-bold ${
                    isIncrease ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {isIncrease ? "+" : ""}
                  {transaction.change} {transaction.ingredient?.unit}
                </p>
              </div>
            </div>
          );
        })}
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
