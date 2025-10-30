import { Decimal } from "../../../../prisma/generated/prisma/runtime/library";
import { Prisma } from "../../../../prisma/generated/prisma";

// ===============================================
// NUTRITION TYPE
// ===============================================

export interface NutritionData {
  calories?: string | number;
  protein?: string;
  carbs?: string;
  fat?: string;
  [key: string]: any; // Allow custom fields in advanced mode
}

// ===============================================
// MENU CATEGORY DTOs
// ===============================================

export interface CreateMenuCategoryDTO {
  name: string;
  slug: string;
}

export interface MenuCategoryResponseDTO {
  id: number;
  name: string;
  slug: string;
  itemsCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

// ===============================================
// MENU ITEM DTOs
// ===============================================

export interface CreateMenuItemDTO {
  name: string;
  price: number;
  sku?: string;
  description?: string;
  categoryId?: number;
  image3dUrl?: string;
  estimatedPrepMinutes?: number;
  videoUrl?: string;
  nutrition?: Prisma.InputJsonValue | null;
}

export interface MenuItemResponseDTO {
  id: number;
  name: string;
  price: Decimal;
  sku?: string;
  description?: string;
  categoryId?: number;
  category?: {
    id: number;
    name: string;
    slug: string;
  };
  image3dUrl?: string;
  estimatedPrepMinutes?: number;
  videoUrl?: string;
  nutrition?: NutritionData | null;
  createdAt: Date;
  updatedAt: Date;
}

// ===============================================
// INGREDIENT RELATION DTOs
// ===============================================

export interface MenuItemIngredientDTO {
  ingredientId: number;
  qty: number;
}

export interface IngredientInfoDTO {
  id: number;
  name: string;
  unit: string;
  qty: number;
  currentStock?: number;
  isAvailable?: boolean;
}

// ===============================================
// CUSTOMER-FACING DTOs
// ===============================================

export interface CustomerMenuCategoryDTO {
  id: number;
  name: string;
  slug: string;
  items: CustomerMenuItemDTO[];
}

export interface CustomerMenuItemDTO {
  id: number;
  name: string;
  price: Decimal;
  description?: string;
  image3dUrl?: string;
  videoUrl?: string;
  estimatedPrepMinutes?: number;
  ingredients?: IngredientInfoDTO[];
  nutrition?: NutritionData | null;
}

// ===============================================
// DETAILED DTOs FOR MANAGEMENT
// ===============================================

export interface MenuItemDetailDTO extends MenuItemResponseDTO {
  ingredients: IngredientInfoDTO[];
  isAvailable: boolean;
}

// ===============================================
// BATCH OPERATION DTOs
// ===============================================

export interface BatchUpdateMenuItemDTO {
  menuItemIds: number[];
  updates: Partial<CreateMenuItemDTO>;
}

// ===============================================
// VALIDATION AND AVAILABILITY DTOs
// ===============================================

export interface MenuAvailabilityCheckDTO {
  availableItems: MenuItemDetailDTO[];
  unavailableItems: MenuItemDetailDTO[];
  allAvailable: boolean;
}

export interface MenuItemAvailabilityDTO {
  item: MenuItemDetailDTO;
  isAvailable: boolean;
  unavailableIngredients: string[];
}

// ===============================================
// CROSS-MODULE INTEGRATION DTOs
// ===============================================

export interface MenuItemIngredientRequirementDTO {
  itemId: number;
  name: string;
  ingredients: {
    ingredientId: number;
    qty: number;
  }[];
}

export interface MenuItemForOrderDTO {
  id: number;
  name: string;
  price: string;
  estimatedPrepMinutes?: number;
  category: {
    id: number;
    name: string;
    slug: string;
  } | null;
  ingredients: {
    id: number;
    name: string;
    qty: number;
    unit: string;
  }[];
}

// ===============================================
// SEARCH AND FILTER DTOs
// ===============================================

export interface MenuSearchFiltersDTO {
  query?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
}

export interface MenuPaginationDTO {
  data: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}
