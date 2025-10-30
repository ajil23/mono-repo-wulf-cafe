/**
 * Category Image Mapping
 * Maps category slugs to their product images and positioning
 */

export interface CategoryImageConfig {
  url: string;
  position: "left" | "right";
  alt: string;
}

export type ImagePosition = "left" | "right";

export const CATEGORY_IMAGES: Record<string, CategoryImageConfig> = {
  rekomendasi: {
    url: "/categories/mont blanc.png",
    position: "left",
    alt: "White Series",
  },
  "white-series": {
    url: "/categories/white series.png",
    position: "right",
    alt: "White Series",
  },
  "green-series": {
    url: "/categories/green series.png",
    position: "left",
    alt: "Green Series",
  },
  "wulf-elixir": {
    url: "/categories/freshcucumber.png",
    position: "right",
    alt: "Wulf Elixir",
  },
  "alpha-choice": {
    url: "/categories/sunset booster.png",
    position: "left",
    alt: "Alpha Choice",
  },
  "black-series": {
    url: "/categories/black series.png",
    position: "right",
    alt: "Black Series",
  },
  makanan: {
    url: "/categories/ayamgoreng.png",
    position: "left",
    alt: "snacks",
  },
  snacks: {
    url: "/categories/croissant.png",
    position: "right",
    alt: "right",
  },
};

/**
 * Get image config for a category
 * Returns null if no image available for the category
 */
export function getCategoryImage(slug: string): CategoryImageConfig | null {
  return CATEGORY_IMAGES[slug.toLowerCase()] || null;
}

/**
 * Get position for a category (with fallback to index-based alternating)
 * @param slug - Category slug
 * @param index - Category index in array (for fallback)
 */
export function getCategoryPosition(
  slug: string,
  index: number
): ImagePosition {
  const imageConfig = CATEGORY_IMAGES[slug.toLowerCase()];

  // If category has defined position, use it
  if (imageConfig?.position) {
    return imageConfig.position;
  }

  // Fallback: alternating based on index
  return index % 2 === 0 ? "left" : "right";
}
