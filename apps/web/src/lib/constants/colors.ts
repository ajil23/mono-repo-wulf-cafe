export interface CategoryColorScheme {
  // Tailwind classes
  gradient: string;
  bgPrimary: string;
  bgSecondary: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  hover: string;

  // CSS variables (for dynamic styles)
  cssVars: {
    primary: string;
    primaryDark: string;
    secondary: string;
    light: string;
  };
}

export const CATEGORY_COLORS: Record<string, CategoryColorScheme> = {
  rekomendasi: {
    gradient: "from-amber-400 via-amber-500 to-amber-600",
    bgPrimary: "bg-amber-500",
    bgSecondary: "bg-amber-600",
    textPrimary: "text-amber-800",
    textSecondary: "text-amber-600",
    border: "border-amber-500",
    hover: "hover:bg-amber-600",
    cssVars: {
      primary: "#f59e0b",
      primaryDark: "#b45309",
      secondary: "#fcd34d",
      light: "#fff7ed",
    },
  },
  "black-series": {
    gradient: "from-amber-800 to-amber-900",
    bgPrimary: "bg-amber-800",
    bgSecondary: "bg-amber-900",
    textPrimary: "text-amber-900",
    textSecondary: "text-amber-800",
    border: "border-amber-800",
    hover: "hover:bg-amber-900",
    cssVars: {
      primary: "#78350f",
      primaryDark: "#451a03",
      secondary: "#92400e",
      light: "#fef3c7",
    },
  },
  "white-series": {
    gradient: "from-[#B77466] to-[#B77466]",
    bgPrimary: "bg-[#B77466]",
    bgSecondary: "bg-[#B77466]",
    textPrimary: "text-[#B77466]",
    textSecondary: "text-[#B77466]",
    border: "border-[#B77466]",
    hover: "hover:bg-[#a36457]",
    cssVars: {
      primary: "#B77466",
      primaryDark: "#8c5649",
      secondary: "#d49a8d",
      light: "#faeae6",
    },
  },
  "wulf-elixir": {
    gradient: "from-lime-500 to-lime-600",
    bgPrimary: "bg-lime-500",
    bgSecondary: "bg-lime-600",
    textPrimary: "text-lime-700",
    textSecondary: "text-lime-600",
    border: "border-lime-500",
    hover: "hover:bg-lime-700",
    cssVars: {
      primary: "#65a30d",
      primaryDark: "#4d7c0f",
      secondary: "#84cc16",
      light: "#ecfccb",
    },
  },
  "alpha-choice": {
    gradient: "from-[#FF9A00] to-[#FF9A00]",
    bgPrimary: "bg-[#FF9A00]",
    bgSecondary: "bg-[#FF9A00]",
    textPrimary: "text-[#FF9A00]",
    textSecondary: "text-[#FFB84D]",
    border: "border-[#FF9A00]",
    hover: "hover:bg-[#e68a00]",
    cssVars: {
      primary: "#FF9A00",
      primaryDark: "#cc7a00",
      secondary: "#FFB84D",
      light: "#fff4e0",
    },
  },
  "green-series": {
    gradient: "from-green-700 to-green-800",
    bgPrimary: "bg-green-700",
    bgSecondary: "bg-green-800",
    textPrimary: "text-green-800",
    textSecondary: "text-green-700",
    border: "border-green-700",
    hover: "hover:bg-green-800",
    cssVars: {
      primary: "#15803d",
      primaryDark: "#166534",
      secondary: "#22c55e",
      light: "#dcfce7",
    },
  },
  makanan: {
    gradient: "from-amber-600 to-amber-700",
    bgPrimary: "bg-amber-600",
    bgSecondary: "bg-amber-700",
    textPrimary: "text-amber-700",
    textSecondary: "text-amber-600",
    border: "border-amber-600",
    hover: "hover:bg-amber-700",
    cssVars: {
      primary: "#d97706",
      primaryDark: "#b45309",
      secondary: "#fde68a",
      light: "#fef3c7",
    },
  },
  snacks: {
    gradient: "from-yellow-400 to-yellow-500",
    bgPrimary: "bg-yellow-500",
    bgSecondary: "bg-yellow-400",
    textPrimary: "text-yellow-600",
    textSecondary: "text-yellow-500",
    border: "border-yellow-500",
    hover: "hover:bg-yellow-600",
    cssVars: {
      primary: "#eab308",
      primaryDark: "#ca8a04",
      secondary: "#facc15",
      light: "#fef9c3",
    },
  },
};

// Default fallback
export const DEFAULT_COLORS: CategoryColorScheme = {
  gradient: "from-zinc-400 to-zinc-500",
  bgPrimary: "bg-zinc-500",
  bgSecondary: "bg-zinc-400",
  textPrimary: "text-zinc-600",
  textSecondary: "text-zinc-500",
  border: "border-zinc-500",
  hover: "hover:bg-zinc-600",
  cssVars: {
    primary: "#71717a",
    primaryDark: "#db2777",
    secondary: "#a1a1aa",
    light: "#f4f4f5",
  },
};

export function getCategoryColors(slug: string): CategoryColorScheme {
  return CATEGORY_COLORS[slug.toLowerCase()] || DEFAULT_COLORS;
}

export type CategorySlug = keyof typeof CATEGORY_COLORS;
