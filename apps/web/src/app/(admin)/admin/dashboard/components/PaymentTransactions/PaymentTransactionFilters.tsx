"use client";

import { useState } from "react";
import { Filter, X } from "lucide-react";
import { PaymentMethod, PaymentStatus } from "@wulfcafe/shared";

interface PaymentTransactionFiltersProps {
  onFilterChange: (filters: {
    status?: PaymentStatus;
    method?: PaymentMethod;
    dateFrom?: string;
    dateTo?: string;
  }) => void;
}

export function PaymentTransactionFilters({
  onFilterChange,
}: PaymentTransactionFiltersProps) {
  const [filters, setFilters] = useState({
    status: undefined as PaymentStatus | undefined,
    method: undefined as PaymentMethod | undefined,
    dateFrom: "",
    dateTo: "",
  });

  const [isExpanded, setIsExpanded] = useState(false);

  const handleApply = () => {
    onFilterChange({
      status: filters.status,
      method: filters.method,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
    });
  };

  const handleReset = () => {
    const resetFilters = {
      status: undefined as PaymentStatus | undefined,
      method: undefined as PaymentMethod | undefined,
      dateFrom: "",
      dateTo: "",
    };
    setFilters(resetFilters);
    onFilterChange({});
  };

  const hasActiveFilters =
    filters.status || filters.method || filters.dateFrom || filters.dateTo;

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Filter Toggle Button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-600" />
          <span className="font-medium text-gray-900">Filters</span>
          {hasActiveFilters && (
            <span className="px-2 py-0.5 bg-[#c17f54] text-white text-xs rounded-full">
              Active
            </span>
          )}
        </div>
        <span className="text-sm text-gray-500">
          {isExpanded ? "Hide" : "Show"}
        </span>
      </button>

      {/* Filter Content */}
      {isExpanded && (
        <div className="p-4 border-t border-gray-200 space-y-4">
          {/* Payment Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Status
            </label>
            <select
              value={filters.status || ""}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value
                    ? (e.target.value as PaymentStatus)
                    : undefined,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            >
              <option value="">All Status</option>
              <option value="SUCCESS">Success</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>

          {/* Payment Method Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Method
            </label>
            <select
              value={filters.method || ""}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  method: e.target.value
                    ? (e.target.value as PaymentMethod)
                    : undefined,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            >
              <option value="">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="QRIS">QRIS</option>
              <option value="GATEWAY">Gateway (Credit/Debit)</option>
            </select>
          </div>

          {/* Date Range Filter */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  setFilters({ ...filters, dateFrom: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  setFilters({ ...filters, dateTo: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleReset}
              disabled={!hasActiveFilters}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-4 h-4" />
              Reset
            </button>
            <button
              onClick={handleApply}
              className="flex-1 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
