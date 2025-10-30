// ================================
// Ingredient Types
// ================================

export interface Ingredient {
  id: number;
  name: string;
  unit: string;
  qty: number;
  currentStock?: number;
  isAvailable?: boolean;
}

// ================================
// Menu Item Types
// ================================

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  description?: string;
  image3dUrl?: string;
  videoUrl?: string;
  estimatedPrepMinutes?: number;
  nutrition?: NutritionData | null;
  ingredients?: Ingredient[];
}

// Detailed version (used for item detail page, validation, etc.)
export interface MenuItemDetail extends MenuItem {
  isAvailable: boolean;
}

// ================================
// Menu Category Types
// ================================

export interface MenuCategory {
  id: number;
  name: string;
  slug: string;
  items: MenuItem[];
  isRecommended?: boolean;
}

// ================================
// Validation & Availability Types
// ================================

export interface MenuValidationResult {
  availableItems: (MenuItemDetail & { isAvailable: true })[];
  unavailableItems: (MenuItemDetail & {
    isAvailable: false;
    unavailableIngredients: string[];
  })[];
  allAvailable: boolean;
}

export interface MenuItemAvailability {
  item: MenuItemDetail;
  isAvailable: boolean;
  unavailableIngredients: string[];
}

// ================================
// Search & Pagination Types
// ================================

export interface MenuSearchParams {
  query?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
}

export interface MenuPagination<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ================================
// Nutrition Types
// ================================

export interface NutritionData {
  calories?: string | number;
  protein?: string;
  carbs?: string;
  fat?: string;
  [key: string]: any;
}
