"use client";

import { TableStatus } from "@wulfcafe/shared";
import { getTableStatusColor } from "@/lib/utils/table";
import { LayoutGrid, CheckCircle2, Circle, Ticket, Wrench } from "lucide-react";

interface TableFiltersProps {
  selectedStatus: string | null;
  onStatusChange: (status: string | null) => void;
  tableCounts?: {
    all: number;
    available: number;
    occupied: number;
    reserved: number;
    maintenance: number;
  };
}

const FILTER_OPTIONS = [
  {
    value: null,
    label: "All",
    icon: LayoutGrid,
  },
  {
    value: TableStatus.AVAILABLE,
    label: "Available",
    icon: CheckCircle2,
  },
  {
    value: TableStatus.OCCUPIED,
    label: "Occupied",
    icon: Circle,
  },
  {
    value: TableStatus.RESERVED,
    label: "Reserved",
    icon: Ticket,
  },
  {
    value: TableStatus.MAINTENANCE,
    label: "Maintenance",
    icon: Wrench,
  },
];

export function TableFilters({
  selectedStatus,
  onStatusChange,
  tableCounts,
}: TableFiltersProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
      {FILTER_OPTIONS.map((option) => {
        const isSelected = selectedStatus === option.value;
        const Icon = option.icon;

        // Hitung jumlah meja per status
        let count = 0;
        if (tableCounts) {
          switch (option.value) {
            case null:
              count = tableCounts.all;
              break;
            case TableStatus.AVAILABLE:
              count = tableCounts.available;
              break;
            case TableStatus.OCCUPIED:
              count = tableCounts.occupied;
              break;
            case TableStatus.RESERVED:
              count = tableCounts.reserved;
              break;
            case TableStatus.MAINTENANCE:
              count = tableCounts.maintenance;
              break;
          }
        }

        return (
          <button
            key={String(option.value ?? "all")}
            onClick={() => onStatusChange(option.value)}
            className={`
              flex items-center justify-center gap-1 
              px-2 py-2 rounded-md 
              font-semibold text-xs whitespace-nowrap 
              transition-all duration-200
              ${
                isSelected
                  ? "bg-gray-900 text-white"
                  : "bg-white text-zinc-700 border border-zinc-300 hover:bg-gray-100"
              }
            `}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{option.label}</span>
            {tableCounts && (
              <span
                className={`
                  ml-1 px-1.5 py-[1px] rounded-full text-[10px] font-bold
                  ${
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-zinc-100 text-zinc-600"
                  }
                `}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
