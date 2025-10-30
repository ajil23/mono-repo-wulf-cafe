"use client";

import { useState, useOptimistic } from "react";
import { Plus } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import { useCartStore } from "@/lib/stores/cart.store";
import { toast } from "sonner";
import type { MenuItem } from "@wulfcafe/shared";
import type { CategoryColorScheme } from "@/lib/constants/colors";

interface ItemCardProps {
  item: MenuItem;
  colors: CategoryColorScheme | null;
  onDetailClick: () => void;
}

export function ItemCard({ item, colors, onDetailClick }: ItemCardProps) {
  const addItem = useCartStore((s) => s.addItem);
  const [isAdding, setIsAdding] = useState(false);

  const handleAddToCart = async () => {
    setIsAdding(true);

    try {
      addItem(item, 1);
      toast.success("Ditambahkan ke keranjang", {
        description: item.name,
        duration: 2000,
      });
    } catch (error) {
      toast.error("Gagal menambahkan ke keranjang");
    } finally {
      // Small delay for better UX
      setTimeout(() => setIsAdding(false), 300);
    }
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-zinc-200 max-w-md mx-auto p-6 sm:p-8">
      <div className="text-left">
        {/* Item Name */}
        <h3 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-3">
          {item.name}
        </h3>

        {/* Description */}
        {item.description && (
          <p className="text-sm sm:text-base text-zinc-600 mb-4 line-clamp-2">
            {item.description}
          </p>
        )}

        {/* Price */}
        <p
          className="text-2xl sm:text-3xl font-bold mb-6"
          style={{ color: colors?.cssVars.primary || "#71717a" }}
        >
          {formatCurrency(Number(item.price))}
        </p>

        {/* Prep Time (if available) */}
        {item.estimatedPrepMinutes && (
          <div className="flex items-center gap-2 mb-6 text-sm text-zinc-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>~{item.estimatedPrepMinutes} menit</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 sm:gap-4">
          <button
            onClick={onDetailClick}
            className="flex-1 border-2 border-zinc-300 text-zinc-700 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-semibold hover:bg-zinc-50 hover:border-zinc-400 transition-all duration-200 text-sm sm:text-base active:scale-95"
          >
            Detail Menu
          </button>

          <button
            onClick={handleAddToCart}
            disabled={isAdding}
            className={`
              flex-1 text-white py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-semibold 
              transition-all duration-200 shadow-lg hover:shadow-xl text-sm sm:text-base
              flex items-center justify-center gap-2 active:scale-95
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
            style={{
              backgroundColor: colors?.cssVars.primary || "#71717a",
            }}
            onMouseEnter={(e) => {
              if (colors?.cssVars.secondary) {
                e.currentTarget.style.backgroundColor =
                  colors.cssVars.secondary;
              }
            }}
            onMouseLeave={(e) => {
              if (colors?.cssVars.primary) {
                e.currentTarget.style.backgroundColor = colors.cssVars.primary;
              }
            }}
          >
            <Plus className="w-5 h-5" />
            {isAdding ? "Menambahkan..." : "Tambah"}
          </button>
        </div>
      </div>
    </div>
  );
}
