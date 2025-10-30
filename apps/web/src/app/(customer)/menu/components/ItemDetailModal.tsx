"use client";

import { useEffect, useState } from "react";
import { X, Loader2, Clock } from "lucide-react";
import { menuApi } from "@/lib/api/menu.api";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import type { MenuItem, MenuItemDetail, NutritionData } from "@wulfcafe/shared";
import type { CategoryColorScheme } from "@/lib/constants/colors";

interface ItemDetailModalProps {
  item: MenuItem;
  colors: CategoryColorScheme | null;
  onClose: () => void;
}

export function ItemDetailModal({
  item,
  colors,
  onClose,
}: ItemDetailModalProps) {
  const [itemDetail, setItemDetail] = useState<MenuItemDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setIsLoading(true);
        const detail = await menuApi.getMenuItemDetail(item.id);
        setItemDetail(detail);
      } catch (err) {
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [item.id]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  const getNutritionData = (): NutritionData | null => {
    if (!itemDetail?.nutrition) return null;

    try {
      if (typeof itemDetail.nutrition === "object") {
        return itemDetail.nutrition as NutritionData;
      }
      if (typeof itemDetail.nutrition === "string") {
        return JSON.parse(itemDetail.nutrition) as NutritionData;
      }
    } catch (e) {
      console.error("Failed to parse nutrition data:", e);
    }

    return null;
  };

  const formatFieldName = (key: string): string => {
    return key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (str) => str.toUpperCase())
      .trim();
  };

  const getSortedNutritionEntries = (data: NutritionData): [string, any][] => {
    return Object.entries(data)
      .filter(
        ([_, value]) => value !== null && value !== undefined && value !== ""
      )
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB));
  };

  const nutritionData = itemDetail ? getNutritionData() : null;
  const nutritionEntries = nutritionData
    ? getSortedNutritionEntries(nutritionData)
    : [];
  const useGridLayout = nutritionEntries.length <= 6; // Grid for ≤6 fields, list for >6

  const getEmbedUrl = (url?: string): string | null => {
    if (!url) return null;

    if (url.includes("youtube.com") || url.includes("youtu.be")) {
      const videoId = url.includes("embed/")
        ? url.split("embed/")[1]?.split("?")[0]
        : url.includes("v=")
        ? url.split("v=")[1]?.split("&")[0]
        : url.includes("youtu.be/")
        ? url.split("youtu.be/")[1]?.split("?")[0]
        : null;
      return videoId
        ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1`
        : null;
    }

    if (url.includes("vimeo.com")) {
      const videoId = url.split("/").pop();
      return `https://player.vimeo.com/video/${videoId}?autoplay=1&muted=1`;
    }

    if (url.includes("publit.io") && url.endsWith(".html")) {
      // Gunakan langsung URL embed Publit.io
      return url;
    }

    // Fallback
    if (url.includes("embed") || url.includes("player")) {
      return url;
    }

    return null;
  };

  const videoEmbedUrl = itemDetail?.videoUrl
    ? getEmbedUrl(itemDetail.videoUrl)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      <div
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg mx-auto max-h-[90vh] overflow-y-auto animate-in zoom-in duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="sticky top-4 right-4 z-10 ml-auto flex items-center justify-center w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-lg hover:bg-white transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5 text-gray-700" />
        </button>

        <div className="px-6 pb-6 pt-4">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-12 h-12 animate-spin text-gray-400 mb-4" />
              <p className="text-gray-600">Memuat detail...</p>
            </div>
          )}

          {error && !isLoading && (
            <ErrorDisplay
              error={error}
              variant="card"
              onRetry={() => window.location.reload()}
            />
          )}

          {itemDetail && !isLoading && (
            <>
              {/* Header */}
              <div className="mb-6 mt-2">
                <h2 className="text-2xl font-bold text-gray-900 mb-2 break-words">
                  {itemDetail.name}
                </h2>

                {itemDetail.description && (
                  <p className="text-gray-600 text-sm leading-relaxed mb-3">
                    {itemDetail.description}
                  </p>
                )}

                {/* Meta Info Badges */}
                {itemDetail.estimatedPrepMinutes && (
                  <div className="flex flex-wrap gap-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 rounded-full">
                      <Clock className="w-3.5 h-3.5 text-gray-600" />
                      <span className="text-xs font-medium text-gray-700">
                        {itemDetail.estimatedPrepMinutes} min
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Video - No Title */}
              {videoEmbedUrl && (
                <div className="mb-6">
                  <div
                    className="relative w-full overflow-hidden rounded-2xl shadow-md"
                    style={{ paddingBottom: "56.25%" }}
                  >
                    <iframe
                      src={videoEmbedUrl}
                      className="absolute top-0 left-0 w-full h-full"
                      title="Video"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}

              {/* Komposisi - Enhanced Bullets */}
              {itemDetail.ingredients && itemDetail.ingredients.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 uppercase tracking-wide">
                    Komposisi
                  </h3>
                  <div className="bg-gray-50 rounded-2xl p-4">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                      {itemDetail.ingredients.map((ingredient) => (
                        <div
                          key={ingredient.id}
                          className="flex items-start gap-2"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-gray-400 mt-1.5 flex-shrink-0" />
                          <span className="text-sm text-gray-700">
                            {ingredient.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Nutrition - Grid Cards (≤6 fields) or Styled List (>6 fields) */}
              {nutritionData && nutritionEntries.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 uppercase tracking-wide">
                    Informasi Nutrisi
                  </h3>

                  {useGridLayout ? (
                    // Grid Layout for ≤6 fields
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {nutritionEntries.map(([key, value]) => (
                        <div
                          key={key}
                          className="bg-gray-50 rounded-xl p-4 text-center"
                        >
                          <div className="text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">
                            {formatFieldName(key)}
                          </div>
                          <div className="text-lg font-bold text-gray-900">
                            {value}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    // Styled List for >6 fields
                    <div className="bg-gray-50 rounded-2xl p-4 space-y-3">
                      {nutritionEntries.map(([key, value]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between py-2 border-b border-gray-200 last:border-0"
                        >
                          <span className="text-sm font-medium text-gray-700">
                            {formatFieldName(key)}
                          </span>
                          <span className="text-sm font-bold text-gray-900">
                            {value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Close Button */}
              <button
                onClick={onClose}
                className="w-full py-3.5 rounded-xl font-semibold transition-colors"
                style={{
                  backgroundColor: colors?.cssVars.primary || "#C67C4E",
                  color: "white",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor =
                    colors?.cssVars.primaryDark || "#A0633E";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor =
                    colors?.cssVars.primary || "#C67C4E";
                }}
              >
                Tutup
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
