"use client";

import { useState } from "react";
import { Poppins } from "next/font/google";
import Image from "next/image";
import { CategoryGrid } from "./CategoryGrid";
import { FloatingCartButton } from "./FloatingCartButton";
import { CartBadge } from "./CartBadge";
import { useMenuSocket } from "@/lib/hooks//socket/useMenuSocket";
import { useQueryClient } from "@tanstack/react-query"; // New
import { useCartStore } from "@/lib/stores/cart.store";
import type { MenuCategory } from "@wulfcafe/shared";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

interface MenuPageClientProps {
  initialCategories: MenuCategory[];
  searchParams: { q?: string; category?: string };
}

export function MenuPageClient({
  initialCategories,
  searchParams,
}: MenuPageClientProps) {
  const [categories] = useState(initialCategories);
  const tableIds = useCartStore((s) => s.tableIds);
  const queryClient = useQueryClient(); // NEW

  const { q: searchQuery, category: categoryFilter } = searchParams;

  // NEW: Refetch function
  const refetchMenu = () => {
    console.log("🔄 Refetching menu data...");
    queryClient.invalidateQueries({ queryKey: ["menu"] });
  };

  // CHANGED: Add refetch props
  useMenuSocket({
    tableIds,
    enableAutoRefetch: true,
    refetchMenu,
    onAvailabilityChanged: (data) => {
      console.log("Availability changed in menu page:", data);
    },
  });

  return (
    <div
      className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 pb-24 ${poppins.className}`}
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-gradient-to-br from-amber-50 to-orange-50/95 backdrop-blur-sm border-b border-zinc-200">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
            <div className="flex items-center gap-2 sm:gap-3">
              <Image
                src="/logo/wulflogo.png"
                alt="Wulf Logo"
                width={48}
                height={48}
                className="w-10 h-10 sm:w-12 sm:h-12 object-contain"
                priority
              />
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-zinc-900">
                Cafe
              </h1>
            </div>

            {/* Desktop Cart Badge */}
            <div className="hidden lg:block">
              <CartBadge />
            </div>
          </div>
        </header>

        {/* Category Grid */}
        <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <CategoryGrid
            categories={categories}
            searchQuery={searchQuery}
            categoryFilter={categoryFilter}
          />
        </main>
      </div>

      {/* Floating Cart Button */}
      <FloatingCartButton />
    </div>
  );
}
