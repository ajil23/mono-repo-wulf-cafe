"use client";

import Link from "next/link";
import Image from "next/image";
import { getCategoryColors } from "@/lib/constants/colors";
import {
  getCategoryImage,
  getCategoryPosition,
} from "@/lib/constants/category-images.constant";
import type { MenuCategory } from "@wulfcafe/shared";

interface CategoryCardProps {
  category: MenuCategory;
  index: number;
}

export function CategoryCard({ category, index }: CategoryCardProps) {
  const colors = getCategoryColors(category.slug);
  const imageConfig = getCategoryImage(category.slug);
  const itemCount = category.items?.length || 0;
  const isRecommended = category.slug.toLowerCase() === "rekomendasi";

  // Get position: use image config position OR fallback to index-based alternating
  const position = getCategoryPosition(category.slug, index);

  // Jika tidak ada image config, gunakan design gradient lama
  if (!imageConfig) {
    return (
      <Link href={`/menu/${category.slug}`} className="group block">
        <div
          className={`
            relative overflow-hidden rounded-2xl sm:rounded-3xl 
            min-h-[160px] sm:min-h-[200px] lg:min-h-[240px]
            bg-gradient-to-br ${colors.gradient}
            shadow-lg hover:shadow-2xl
            transform hover:scale-[1.02] active:scale-[0.98]
            transition-all duration-300 ease-out
          `}
        >
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-white -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-white translate-y-1/2 -translate-x-1/2" />
          </div>

          {/* Content */}
          <div className="relative z-10 p-6 sm:p-8 h-full flex flex-col justify-between">
            <div>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-2 drop-shadow-lg">
                {category.name}
              </h2>
              <p className="text-white/90 text-sm sm:text-base">
                {itemCount} menu tersedia
              </p>
            </div>

            {/* Arrow Icon */}
            <div className="flex justify-end">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center group-hover:bg-white/30 transition-colors">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 sm:h-6 sm:w-6 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Hover Overlay */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300" />
        </div>
      </Link>
    );
  }

  // Enhanced design dengan floating images
  return (
    <Link href={`/menu/${category.slug}`} className="group block relative">
      {/* Recommended Badge - Outside card to avoid overflow clip */}
      {isRecommended && (
        <div className="absolute -top-2 -right-2 sm:-top-3 sm:-right-3 z-20">
          <div className="recommended-badge bg-white px-3 py-2 sm:px-4 sm:py-3 rounded-xl transform rotate-3 group-hover:rotate-6 transition-transform duration-300">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="star-icon w-4 h-4 sm:w-5 sm:h-5 text-amber-500 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              <span className="font-bold text-amber-600 text-xs sm:text-sm">
                Recommended
              </span>
            </div>
          </div>
        </div>
      )}

      <div
        className={`
          relative overflow-hidden rounded-2xl sm:rounded-3xl 
          min-h-[140px] sm:min-h-[180px] lg:min-h-[220px] xl:min-h-[240px]
          bg-gradient-to-r ${colors.gradient}
          shadow-lg hover:shadow-2xl
          transform hover:scale-[1.02] active:scale-[0.98]
          transition-all duration-300 ease-out
          p-6 sm:p-8
        `}
      >
        {/* Gradient overlay untuk desktop - blur gambar di area text */}
        <div
          className={`
            hidden lg:block
            absolute inset-0 z-[1]
            ${
              position === "left"
                ? "bg-gradient-to-r from-black/40 via-black/20 to-transparent"
                : "bg-gradient-to-l from-black/40 via-black/20 to-transparent"
            }
          `}
        />

        {/* Floating Image */}
        <div
          className={`
            absolute
            ${
              position === "left"
                ? "-left-15 sm:-left-12 md:-left-14 lg:-left-12 xl:-left-14"
                : "-right-15 sm:-right-12 md:-right-14 lg:-right-12 xl:-right-14"
            }
            -top-13 sm:-top-12 md:-top-14 lg:-top-12 xl:-top-14
          `}
        >
          <div className="w-48 h-48 sm:w-64 sm:h-64 md:w-72 md:h-72 lg:w-64 lg:h-64 xl:w-72 xl:h-72 relative group-hover:scale-105 transition-transform duration-300">
            <Image
              src={imageConfig.url}
              alt={imageConfig.alt}
              width={384}
              height={384}
              className="w-full h-full object-cover"
              priority={index === 0}
            />
          </div>
        </div>

        {/* Text Content - Clean di mobile, visible di desktop dengan gradient overlay */}
        <div
          className={`
            relative z-10 flex flex-col justify-center h-full
            ${
              position === "left"
                ? "ml-auto text-right max-w-[200px] sm:max-w-[280px] md:max-w-[300px] lg:max-w-[200px] xl:max-w-[240px]"
                : "mr-auto text-left max-w-[200px] sm:max-w-[280px] md:max-w-[300px] lg:max-w-[200px] xl:max-w-[240px]"
            }
          `}
        >
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-bold text-white mb-2 leading-tight lg:drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
            {category.name}
          </h2>
          <p className="text-white text-sm sm:text-base md:text-lg lg:text-sm xl:text-base leading-relaxed lg:drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            {itemCount} menu tersedia
          </p>
        </div>

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300 rounded-2xl sm:rounded-3xl" />
      </div>
    </Link>
  );
}
