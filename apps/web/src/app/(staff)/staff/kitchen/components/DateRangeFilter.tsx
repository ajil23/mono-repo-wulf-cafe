"use client";

import { useState } from "react";
import { Calendar, X } from "lucide-react";

interface DateRangeFilterProps {
  onFilterChange: (dateFrom?: string, dateTo?: string) => void;
  defaultToToday?: boolean;
}

export function DateRangeFilter({
  onFilterChange,
  defaultToToday = true,
}: DateRangeFilterProps) {
  const [showFilter, setShowFilter] = useState(false);
  const [dateFrom, setDateFrom] = useState<string>(() => {
    if (defaultToToday) {
      const today = new Date();
      return today.toISOString().split("T")[0];
    }
    return "";
  });
  const [dateTo, setDateTo] = useState<string>(() => {
    if (defaultToToday) {
      const today = new Date();
      return today.toISOString().split("T")[0];
    }
    return "";
  });

  const handleApply = () => {
    onFilterChange(dateFrom || undefined, dateTo || undefined);
    setShowFilter(false);
  };

  const handleReset = () => {
    // Reset to today
    const today = new Date().toISOString().split("T")[0];
    setDateFrom(today);
    setDateTo(today);
    onFilterChange(today, today);
    setShowFilter(false);
  };

  const getDisplayText = () => {
    if (!dateFrom && !dateTo) return "Pilih Tanggal";

    const formatDate = (dateStr: string) => {
      const date = new Date(dateStr);
      return date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
      });
    };

    if (dateFrom === dateTo) {
      return formatDate(dateFrom);
    }

    if (dateFrom && dateTo) {
      return `${formatDate(dateFrom)} - ${formatDate(dateTo)}`;
    }

    if (dateFrom) {
      return `Dari ${formatDate(dateFrom)}`;
    }

    return `Sampai ${formatDate(dateTo)}`;
  };

  return (
    <div className="relative">
      {/* Trigger Button - FULL WIDTH */}
      <button
        onClick={() => setShowFilter(!showFilter)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-gray-600 flex-shrink-0" />
          <span className="text-gray-700 text-left">{getDisplayText()}</span>
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${
            showFilter ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {/* Dropdown Filter - FIXED POSITIONING */}
      {showFilter && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowFilter(false)}
          />

          {/* Filter Panel - LEFT ALIGNED, NOT RIGHT */}
          <div className="absolute left-0 top-full mt-2 w-full bg-white rounded-lg shadow-xl border border-gray-200 z-50 p-4 max-h-[calc(100vh-200px)] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900 text-sm">
                Filter Tanggal
              </h3>
              <button
                onClick={() => setShowFilter(false)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>

            {/* Date From */}
            <div className="mb-3">
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#c17f54] focus:border-transparent"
              />
            </div>

            {/* Date To */}
            <div className="mb-4">
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#c17f54] focus:border-transparent"
              />
            </div>

            {/* Quick Filters */}
            <div className="mb-4">
              <p className="text-xs font-medium text-gray-600 mb-2">
                Pilihan Cepat
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const today = new Date().toISOString().split("T")[0];
                    setDateFrom(today);
                    setDateTo(today);
                  }}
                  className="px-3 py-2 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Hari Ini
                </button>
                <button
                  onClick={() => {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    const dateStr = yesterday.toISOString().split("T")[0];
                    setDateFrom(dateStr);
                    setDateTo(dateStr);
                  }}
                  className="px-3 py-2 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Kemarin
                </button>
                <button
                  onClick={() => {
                    const today = new Date();
                    const weekAgo = new Date();
                    weekAgo.setDate(weekAgo.getDate() - 7);
                    setDateFrom(weekAgo.toISOString().split("T")[0]);
                    setDateTo(today.toISOString().split("T")[0]);
                  }}
                  className="px-3 py-2 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  7 Hari Terakhir
                </button>
                <button
                  onClick={() => {
                    const today = new Date();
                    const monthAgo = new Date();
                    monthAgo.setDate(monthAgo.getDate() - 30);
                    setDateFrom(monthAgo.toISOString().split("T")[0]);
                    setDateTo(today.toISOString().split("T")[0]);
                  }}
                  className="px-3 py-2 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  30 Hari Terakhir
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                onClick={handleReset}
                className="flex-1 px-3 py-2 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Reset
              </button>
              <button
                onClick={handleApply}
                className="flex-1 px-3 py-2 text-sm font-medium bg-[#c17f54] text-white rounded-lg hover:bg-[#a56a42] transition-colors"
              >
                Terapkan
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
