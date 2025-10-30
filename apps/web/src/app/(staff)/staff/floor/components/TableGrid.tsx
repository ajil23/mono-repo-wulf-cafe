"use client";

import { TableCard } from "./TableCard";
import type { CafeTable } from "@wulfcafe/shared";
import { Loader2 } from "lucide-react";

interface TableGridProps {
  tables: CafeTable[];
  isLoading?: boolean;
  onCleanup: (table: CafeTable) => void;
  onViewDetails?: (table: CafeTable) => void;
}

export function TableGrid({
  tables,
  isLoading,
  onCleanup,
  onViewDetails,
}: TableGridProps) {
  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-amber-700 mx-auto mb-4" />
          <p className="text-zinc-600">Loading tables...</p>
        </div>
      </div>
    );
  }

  // Empty state
  if (!tables || tables.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center max-w-md">
          <div className="text-7xl mb-4">🪑</div>
          <h3 className="text-xl font-bold text-zinc-900 mb-2">
            No Tables Found
          </h3>
          <p className="text-zinc-600">
            No tables match your current filter. Try adjusting your filters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="
        grid gap-4 sm:gap-5
        grid-cols-1 
        sm:grid-cols-2 
        lg:grid-cols-3 
        xl:grid-cols-4
        2xl:grid-cols-5
      "
    >
      {tables.map((table) => (
        <TableCard
          key={table.id}
          table={table}
          onCleanup={onCleanup}
          onViewDetails={onViewDetails}
        />
      ))}
    </div>
  );
}
