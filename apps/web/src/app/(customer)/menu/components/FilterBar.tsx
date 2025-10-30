"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition, useEffect, useState } from "react";
import type { MenuCategory } from "@wulfcafe/shared";

interface FilterBarProps {
  categories: MenuCategory[];
  selectedCategory?: string;
}

export function FilterBar({ categories, selectedCategory }: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Local state to track active filter
  const [activeFilter, setActiveFilter] = useState(selectedCategory || "all");

  // Sync with URL changes
  useEffect(() => {
    const categoryParam = searchParams.get("category");
    setActiveFilter(categoryParam || "all");
  }, [searchParams]);

  const allCategories = [
    { slug: "all", name: "Semua" },
    ...categories.map((cat) => ({ slug: cat.slug, name: cat.name })),
  ];

  const handleFilterChange = (categorySlug: string) => {
    setActiveFilter(categorySlug); // Update local state immediately

    const params = new URLSearchParams(searchParams.toString());

    if (categorySlug === "all") {
      params.delete("category");
    } else {
      params.set("category", categorySlug);
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {allCategories.map((cat) => {
        const isActive = activeFilter === cat.slug;

        return (
          <button
            key={cat.slug}
            onClick={() => handleFilterChange(cat.slug)}
            disabled={isPending}
            className={`
              px-4 sm:px-5 py-2 sm:py-2.5 rounded-full font-medium text-sm sm:text-base whitespace-nowrap
              transition-all duration-200 disabled:opacity-50
              ${
                isActive
                  ? "bg-zinc-900 text-white shadow-lg scale-105"
                  : "bg-white text-zinc-700 border border-zinc-300 hover:border-zinc-900 hover:shadow-md"
              }
            `}
          >
            {cat.name}
          </button>
        );
      })}
    </div>
  );
}
