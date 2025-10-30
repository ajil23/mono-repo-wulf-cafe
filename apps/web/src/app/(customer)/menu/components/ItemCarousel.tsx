"use client";

import { useState, useEffect } from "react";
import { ItemCard } from "./ItemCard";
import { ItemDetailModal } from "./ItemDetailModal";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MenuCategory, MenuItem } from "@wulfcafe/shared";
import type { CategoryColorScheme } from "@/lib/constants/colors";
import Image from "next/image";
import { useSwipeable } from "react-swipeable";

interface ItemCarouselProps {
  items: MenuItem[];
  category: MenuCategory;
  colors: CategoryColorScheme | null;
}

export function ItemCarousel({ items, category, colors }: ItemCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  // Reset index kalau items berubah dan currentIndex jadi invalid
  useEffect(() => {
    if (currentIndex >= items.length && items.length > 0) {
      setCurrentIndex(0);
    }
  }, [items.length, currentIndex]);

  // useSwipeable dipanggil SEBELUM early return
  const handlers = useSwipeable({
    onSwipedLeft: () => {
      if (items.length > 0) {
        setCurrentIndex((prev) => (prev + 1) % items.length);
      }
    },
    onSwipedRight: () => {
      if (items.length > 0) {
        setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    },
    preventScrollOnSwipe: true,
    trackMouse: true,
  });

  // Safe to early return AFTER all hooks
  if (items.length === 0) {
    return (
      <div className="text-center py-16 sm:py-24">
        <div className="text-6xl sm:text-7xl mb-4">🍽️</div>
        <h3 className="text-xl sm:text-2xl font-bold text-zinc-900 mb-2">
          Tidak ada menu
        </h3>
        <p className="text-sm sm:text-base text-zinc-600">
          Belum ada menu yang tersedia di kategori ini
        </p>
      </div>
    );
  }

  const currentItem = items[currentIndex];

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % items.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleDotClick = (index: number) => {
    setCurrentIndex(index);
  };

  return (
    <>
      <div className="max-w-4xl mx-auto">
        {/* Carousel Container */}
        <div className="relative">
          {/* Product Image + Swipe */}
          <div
            {...handlers}
            className="flex justify-center mb-8 sm:mb-12 touch-pan-y select-none"
          >
            <div className="w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 relative drop-shadow-2xl">
              {currentItem.image3dUrl ? (
                <Image
                  src={currentItem.image3dUrl}
                  alt={currentItem.name}
                  fill
                  className="object-contain transition-all duration-300"
                  priority={currentIndex === 0}
                  loading={currentIndex === 0 ? "eager" : "lazy"}
                  sizes="(max-width: 640px) 16rem, (max-width: 768px) 20rem, 24rem"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-zinc-100 rounded-2xl">
                  <span className="text-zinc-400 text-lg">No Image</span>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Arrows */}
          {items.length > 1 && (
            <>
              {/* Tombol Kiri */}
              <button
                onClick={handlePrev}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 
          w-9 h-9 sm:w-12 sm:h-12 rounded-full
          bg-white/95 backdrop-blur-md shadow-md 
          active:scale-90 transition-transform duration-150
          flex items-center justify-center
          border border-white/30 z-10"
                style={{
                  color: colors?.cssVars.primary || "#444",
                }}
                aria-label="Previous item"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              {/* Tombol Kanan */}
              <button
                onClick={handleNext}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 
          w-9 h-9 sm:w-12 sm:h-12 rounded-full
          bg-white/95 backdrop-blur-md shadow-md 
          active:scale-90 transition-transform duration-150
          flex items-center justify-center
          border border-white/30 z-10"
                style={{
                  color: colors?.cssVars.primary || "#444",
                }}
                aria-label="Next item"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </>
          )}
        </div>

        {/* Item Card */}
        <ItemCard
          item={currentItem}
          colors={colors}
          onDetailClick={() => setSelectedItem(currentItem)}
        />

        {/* Dots Indicator with Dynamic Color */}
        {items.length > 1 && (
          <div className="flex justify-center mt-8 gap-3">
            {items.map((_, index) => (
              <button
                key={index}
                onClick={() => handleDotClick(index)}
                className={`
                  w-3 h-3 rounded-full transition-all duration-300
                  ${index === currentIndex ? "scale-125" : "hover:scale-110"}
                `}
                style={{
                  backgroundColor:
                    index === currentIndex
                      ? colors?.cssVars.primary || "#71717a"
                      : "#d4d4d8",
                }}
                aria-label={`Go to item ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Item Detail Modal */}
      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          colors={colors}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </>
  );
}
