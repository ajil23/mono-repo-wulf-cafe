"use client";

import { useMemo } from "react";
import { CategoryCard } from "./CategoryCard";
import type { MenuCategory } from "@wulfcafe/shared";

interface CategoryGridProps {
  categories: MenuCategory[];
  searchQuery?: string;
  categoryFilter?: string;
}

export function CategoryGrid({
  categories,
  searchQuery,
  categoryFilter,
}: CategoryGridProps) {
  // Filter categories based on search and category filter
  const filteredCategories = useMemo(() => {
    let filtered = categories;

    // Apply category filter
    if (categoryFilter && categoryFilter !== "all") {
      filtered = filtered.filter(
        (cat) => cat.slug.toLowerCase() === categoryFilter.toLowerCase()
      );
    }

    // Apply search query
    if (searchQuery && searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered
        .map((cat) => ({
          ...cat,
          items: cat.items.filter(
            (item) =>
              item.name.toLowerCase().includes(query) ||
              item.description?.toLowerCase().includes(query)
          ),
        }))
        .filter((cat) => cat.items.length > 0);
    }

    return filtered;
  }, [categories, searchQuery, categoryFilter]);

  // Sort categories untuk consistent pattern
  const sortedCategories = useMemo(() => {
    const SORT_ORDER = [
      "rekomendasi",
      "white-series",
      "green-series",
      "wulf-elixir",
      "alpha-choice",
      "black-series",
      "makanan",
      "snacks",
    ];

    return [...filteredCategories].sort((a, b) => {
      const indexA = SORT_ORDER.indexOf(a.slug.toLowerCase());
      const indexB = SORT_ORDER.indexOf(b.slug.toLowerCase());

      // Categories not in SORT_ORDER go to end
      const orderA = indexA === -1 ? 999 : indexA;
      const orderB = indexB === -1 ? 999 : indexB;

      return orderA - orderB;
    });
  }, [filteredCategories]);

  if (sortedCategories.length === 0) {
    return (
      <div className="text-center py-16 sm:py-24">
        <div className="text-6xl sm:text-7xl mb-4">🔍</div>
        <h3 className="text-xl sm:text-2xl font-bold text-zinc-900 mb-2">
          Tidak ada hasil
        </h3>
        <p className="text-sm sm:text-base text-zinc-600">
          {searchQuery
            ? `Tidak ditemukan menu dengan kata kunci "${searchQuery}"`
            : "Tidak ada kategori yang tersedia"}
        </p>
      </div>
    );
  }

  return (
    <div
      className="
        grid grid-cols-1 
        sm:grid-cols-2 
        lg:grid-cols-3 
        xl:grid-cols-4 
        gap-8 sm:gap-10 lg:gap-12
        mt-8 sm:mt-12
      "
    >
      {sortedCategories.map((category, index) => (
        <CategoryCard key={category.id} category={category} index={index} />
      ))}
    </div>
  );
}
