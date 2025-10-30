"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import { ArrowLeft, Loader2 } from "lucide-react";
import Image from "next/image";
import { ItemCarousel } from "../components/ItemCarousel";
import { ItemSearchBar } from "../components/ItemSearchBar";
import { FloatingCartButton } from "../components/FloatingCartButton";
import { CartBadge } from "../components/CartBadge";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import { useCustomerMenu } from "@/lib/hooks/useMenu";
import { getCategoryColors } from "@/lib/constants/colors";
import { useMenuSocket } from "@/lib/hooks/socket/useMenuSocket";
import { useCartStore } from "@/lib/stores/cart.store";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export default function CategoryItemsPage() {
  const params = useParams();
  const router = useRouter();
  const categorySlug = params.category as string;

  const { data: menuCategories, isLoading, error, refetch } = useCustomerMenu();
  const tableIds = useCartStore((s) => s.tableIds);
  const [searchQuery, setSearchQuery] = useState("");

  const category = menuCategories?.find(
    (cat) => cat.slug.toLowerCase() === categorySlug.toLowerCase()
  );

  const colors = category ? getCategoryColors(category.slug) : null;

  useMenuSocket({
    tableIds,
    enableAutoRefetch: true,
    refetchMenu: refetch,
    onAvailabilityChanged: (data) => {
      if (!category) return;

      // ✅ FIXED: Changed from affectedItems to changedItems
      const affectedInCategory = data.changedItems?.some(
        (item: any) => item.category === category.name
      );

      if (affectedInCategory) {
        console.log("📋 Category affected - auto-refetching");
      }
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f0eb]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-zinc-900 mx-auto mb-4" />
          <p className="text-zinc-600">Memuat menu...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorDisplay
        error={error}
        variant="fullpage"
        onRetry={() => refetch()}
      />
    );
  }

  if (!category) {
    return (
      <ErrorDisplay
        error={new Error(`Kategori "${categorySlug}" tidak ditemukan`)}
        variant="fullpage"
        onRetry={() => router.push("/menu")}
      />
    );
  }

  const filteredItems = searchQuery.trim()
    ? category.items.filter(
        (item) =>
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : category.items;

  return (
    <div className={`min-h-screen bg-[#f5f0eb] pb-24 ${poppins.className}`}>
      {/* Header - Adopsi Tim Frontend Style */}
      <header className="bg-[#f5f0eb] border-b border-gray-200 shadow-sm">
        <div className="max-w-[1300px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
          <div className="flex items-center justify-between mb-4">
            {/* Left Section: Arrow + Logo + Title */}
            <div className="flex items-center gap-3 sm:gap-4">
              {/* Back Button (ArrowLeft) - posisi di kiri logo */}
              <button
                onClick={() => router.back()}
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white transition-colors shadow-md ${colors?.bgPrimary} ${colors?.hover}`}
              >
                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              {/* Logo */}
              <Image
                src="/logo/wulflogo.png"
                alt="Wolf Logo"
                width={40}
                height={40}
                className="object-contain w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12"
                priority
              />

              {/* Title */}
              <div>
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">
                  {category.name}
                </h1>
                <p className="text-xs sm:text-sm text-gray-600">
                  {filteredItems.length} menu tersedia
                </p>
              </div>
            </div>

            {/* Right Section */}
            <div className="hidden lg:block">
              <CartBadge />
            </div>
          </div>

          {/* Search Bar */}
          <ItemSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={`Cari di ${category.name}...`}
          />
        </div>
      </header>

      {/* Item Carousel */}
      <main className="max-w-[1300px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24">
        <ItemCarousel
          items={filteredItems}
          category={category}
          colors={colors}
        />
      </main>

      {/* Floating Cart Button - Visible on mobile */}
      <FloatingCartButton />
    </div>
  );
}
