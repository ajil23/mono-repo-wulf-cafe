"use client";

import { ChefHat, Loader2, CheckCircle2, UtensilsCrossed } from "lucide-react";

interface KitchenFiltersProps {
  selectedFilter: "all" | "PREPARING" | "READY" | "SERVED";
  onFilterChange: (filter: "all" | "PREPARING" | "READY" | "SERVED") => void;
  counts: {
    all: number;
    preparing: number;
    ready: number;
    served: number;
  };
}

export function KitchenFilters({
  selectedFilter,
  onFilterChange,
  counts,
}: KitchenFiltersProps) {
  const FILTER_OPTIONS = [
    {
      key: "all" as const,
      label: "All",
      icon: ChefHat,
      color: {
        bg: "bg-zinc-900",
        text: "text-white",
        border: "border-zinc-800",
      },
      count: counts.all,
    },
    {
      key: "PREPARING" as const,
      label: "Preparing",
      icon: Loader2,
      color: {
        bg: "bg-amber-100",
        text: "text-amber-800",
        border: "border-amber-300",
      },
      count: counts.preparing,
    },
    {
      key: "READY" as const,
      label: "Ready",
      icon: CheckCircle2,
      color: {
        bg: "bg-green-100",
        text: "text-green-800",
        border: "border-green-300",
      },
      count: counts.ready,
    },
    {
      key: "SERVED" as const,
      label: "Served",
      icon: UtensilsCrossed,
      color: {
        bg: "bg-blue-100",
        text: "text-blue-800",
        border: "border-blue-300",
      },
      count: counts.served,
    },
  ];

  return (
    <div className="p-3 border-b border-[#E3E3E3]">
      <div className="flex flex-wrap gap-2 justify-between">
        {FILTER_OPTIONS.map((filter) => {
          const isSelected = selectedFilter === filter.key;
          const Icon = filter.icon;

          return (
            <button
              key={filter.key}
              onClick={() => onFilterChange(filter.key)}
              className={`
                flex items-center justify-center gap-1 w-[calc(50%-4px)]
                px-2 py-2 rounded-md text-xs font-semibold border-2 transition-all duration-200
                ${
                  isSelected
                    ? `${filter.color.bg} ${filter.color.text} ${filter.color.border}`
                    : "bg-white text-zinc-700 border-zinc-300 hover:border-zinc-400"
                }
              `}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{filter.label}</span>
              <span
                className={`ml-1 px-1.5 py-[1px] rounded-full text-[10px] font-bold ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {filter.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
