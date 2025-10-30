export interface InventoryIngredient {
  id: number;
  name: string;
  unit: string;
  currentStock: number;
  lowStockAlert?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIngredient {
  name: string;
  unit: string;
  currentStock: number;
  lowStockAlert?: number;
}

export interface UpdateIngredient {
  name?: string;
  unit?: string;
  lowStockAlert?: number;
}

export interface StockTransaction {
  id: number;
  ingredientId: number;
  ingredient: {
    id: number;
    name: string;
    unit: string;
  };
  change: number;
  reason?: string;
  refOrderItemIds?: number[];
  createdByStaffId?: number;
  createdAt: string;
}

export interface CreateStockTransaction {
  ingredientId: number;
  change: number;
  reason?: string;
  refOrderItemIds?: number[];
  createdByStaffId?: number;
}

export interface StockAdjustment {
  ingredientId: number;
  newStock: number;
  reason: string;
  createdByStaffId?: number;
}

export interface IngredientStockStatus extends InventoryIngredient {
  stockStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  usageCount?: number;
}

export interface LowStockAlert {
  ingredient: InventoryIngredient;
  currentStock: number;
  alertThreshold: number;
  affectedMenuItems: {
    id: number;
    name: string;
    category?: string;
  }[];
}

export interface InventoryPagination<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface IngredientFilters {
  name?: string;
  unit?: string;
  stockStatus?: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  hasLowStockAlert?: boolean;
  minStock?: number;
  maxStock?: number;
}

export interface StockTransactionFilters {
  ingredientId?: number;
  dateFrom?: string;
  dateTo?: string;
  reasonContains?: string;
  changeType?: "IN" | "OUT" | "ALL";
  staffId?: number;
}
