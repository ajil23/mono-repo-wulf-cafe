"use client";

import {
  Grid3x3,
  Clock,
  ChefHat,
  CheckCheck,
  CheckCircle,
  Utensils,
  XCircle,
  RotateCcw,
} from "lucide-react";
import { OrderStatus } from "@wulfcafe/shared";

interface OrderFiltersProps {
  filter: "all" | OrderStatus;
  onFilterChange: (filter: "all" | OrderStatus) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  dateFrom: string;
  onDateFromChange: (date: string) => void;
  dateTo: string;
  onDateToChange: (date: string) => void;
  onClearFilters: () => void;
  getStatusCount: (status: OrderStatus) => number;
  getAllCount: () => number;
}

export default function OrderFilters({
  filter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  onClearFilters,
  getStatusCount,
  getAllCount,
}: OrderFiltersProps) {
  const getStatusIcon = (status: OrderStatus | "all") => {
    switch (status) {
      case "all":
        return Grid3x3;
      case "PENDING":
        return Clock;
      case "PREPARING":
        return ChefHat;
      case "READY":
        return CheckCheck;
      case "COMPLETED":
        return CheckCircle;
      case "SERVED":
        return Utensils;
      case "CANCELED":
        return XCircle;
      default:
        return Clock;
    }
  };

  const getStatusLabel = (status: OrderStatus | "all") => {
    switch (status) {
      case "all":
        return "All";
      case "PENDING":
        return "Pending";
      case "PREPARING":
        return "Preparing";
      case "READY":
        return "Ready";
      case "COMPLETED":
        return "Completed";
      case "SERVED":
        return "Served";
      case "CANCELED":
        return "Canceled";
      default:
        return "";
    }
  };

  const statusFilters: Array<"all" | OrderStatus> = [
    "all",
    OrderStatus.PENDING,
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.COMPLETED,
    OrderStatus.SERVED,
    OrderStatus.CANCELED,
  ];

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3">
      {/* Search & Date Range */}
      <div className="flex gap-3 mb-3 flex-col sm:flex-row">
        {/* Search input */}
        <input
          type="text"
          placeholder="Search by name or order ID..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 text-sm"
        />

        {/* Date inputs (wrapped for mobile responsiveness) */}
        <div className="flex gap-2 w-full sm:w-auto">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
            className="flex-1 sm:flex-none px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 text-sm"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
            className="flex-1 sm:flex-none px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 text-sm"
          />
        </div>

        {(searchQuery || dateFrom || dateTo) && (
          <button
            onClick={onClearFilters}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center justify-center gap-2 text-sm font-medium w-full sm:w-auto"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto">
        {statusFilters.map((status) => {
          const StatusIcon = getStatusIcon(status);
          const count =
            status === "all"
              ? getAllCount()
              : getStatusCount(status as OrderStatus);

          return (
            <button
              key={status}
              onClick={() => onFilterChange(status)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-colors whitespace-nowrap ${
                filter === status
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <StatusIcon className="w-4 h-4" />
              {getStatusLabel(status)}
              <span
                className={`ml-1 ${
                  filter === status ? "text-white" : "text-gray-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
