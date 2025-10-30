"use client";

import { useState } from "react";
import { Filter, X } from "lucide-react";

interface StockTransactionFiltersProps {
  onFilterChange: (filters: {
    changeType?: "IN" | "OUT" | "ALL";
    dateFrom?: string;
    dateTo?: string;
    ingredientId?: number;
  }) => void;
  availableIngredients: Array<{ id: number; name: string }>;
}

export function StockTransactionFilters({
  onFilterChange,
  availableIngredients,
}: StockTransactionFiltersProps) {
  const [filters, setFilters] = useState({
    changeType: "ALL" as "IN" | "OUT" | "ALL",
    dateFrom: "",
    dateTo: "",
    ingredientId: undefined as number | undefined,
  });

  const [isExpanded, setIsExpanded] = useState(false);

  const handleApply = () => {
    onFilterChange(filters);
  };

  const handleReset = () => {
    const resetFilters = {
      changeType: "ALL" as "IN" | "OUT" | "ALL",
      dateFrom: "",
      dateTo: "",
      ingredientId: undefined,
    };
    setFilters(resetFilters);
    onFilterChange(resetFilters);
  };

  const hasActiveFilters =
    filters.changeType !== "ALL" ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.ingredientId;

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
          {/* Transaction Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Transaction Type
            </label>
            <div className="flex gap-2">
              {(["ALL", "IN", "OUT"] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setFilters({ ...filters, changeType: type })}
                  className={`flex-1 px-4 py-2 rounded-lg border-2 transition-colors ${
                    filters.changeType === type
                      ? "border-[#c17f54] bg-[#c17f54]/10 text-[#c17f54] font-medium"
                      : "border-gray-300 text-gray-600 hover:border-gray-400"
                  }`}
                >
                  {type === "ALL"
                    ? "All Types"
                    : type === "IN"
                    ? "Stock In"
                    : "Stock Out"}
                </button>
              ))}
            </div>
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

          {/* Ingredient Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Ingredient
            </label>
            <select
              value={filters.ingredientId || ""}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  ingredientId: e.target.value
                    ? parseInt(e.target.value)
                    : undefined,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            >
              <option value="">All Ingredients</option>
              {availableIngredients.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name}
                </option>
              ))}
            </select>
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
