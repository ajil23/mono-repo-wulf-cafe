// ===============================================
// INGREDIENT DTOs
// ===============================================

export interface CreateIngredientDTO {
  name: string;
  unit: string;
  currentStock: number;
  lowStockAlert?: number;
}

export interface IngredientResponseDTO {
  id: number;
  name: string;
  unit: string;
  currentStock: number;
  lowStockAlert?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateIngredientDTO {
  name?: string;
  unit?: string;
  lowStockAlert?: number;
}

// ===============================================
// STOCK TRANSACTION DTOs
// ===============================================

export interface CreateStockTransactionDTO {
  ingredientId: number;
  change: number; // Positive for stock in, negative for stock out
  reason?: string;
  refOrderItemIds?: number[];
  createdByStaffId?: number;
}

export interface StockTransactionResponseDTO {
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
  createdAt: Date;
}

// ===============================================
// STOCK MANAGEMENT DTOs
// ===============================================

export interface StockAdjustmentDTO {
  ingredientId: number;
  newStock: number;
  reason: string;
  createdByStaffId?: number;
}

export interface BulkStockAdjustmentDTO {
  adjustments: StockAdjustmentDTO[];
}

export interface StockDeductionDTO {
  ingredientId: number;
  quantity: number;
  refOrderItemIds?: number[];
}

export interface BulkStockDeductionDTO {
  deductions: StockDeductionDTO[];
}

// ===============================================
// MONITORING AND REPORTING DTOs
// ===============================================

export interface IngredientStockStatusDTO extends IngredientResponseDTO {
  stockStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  usageCount?: number; // How many menu items use this ingredient
}

export interface LowStockAlertDTO {
  ingredient: IngredientResponseDTO;
  currentStock: number;
  alertThreshold: number;
  affectedMenuItems: {
    id: number;
    name: string;
    category?: string;
  }[];
}

export interface StockMovementReportDTO {
  ingredientId: number;
  ingredientName: string;
  unit: string;
  openingStock: number;
  stockIn: number;
  stockOut: number;
  closingStock: number;
  transactions: StockTransactionResponseDTO[];
}

// ===============================================
// INTEGRATION DTOs
// ===============================================

export interface IngredientAvailabilityDTO {
  ingredientId: number;
  name: string;
  unit: string;
  currentStock: number;
  requiredQuantity: number;
  isAvailable: boolean;
  shortfall?: number;
}

export interface MenuItemIngredientCheckDTO {
  menuItemId: number;
  menuItemName: string;
  ingredients: IngredientAvailabilityDTO[];
  isFullyAvailable: boolean;
}

// ===============================================
// SEARCH AND FILTER DTOs
// ===============================================

export interface IngredientSearchFiltersDTO {
  name?: string;
  unit?: string;
  stockStatus?: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  hasLowStockAlert?: boolean;
  minStock?: number;
  maxStock?: number;
}

export interface StockTransactionFiltersDTO {
  ingredientId?: number;
  dateFrom?: Date;
  dateTo?: Date;
  reasonContains?: string;
  changeType?: "IN" | "OUT" | "ALL";
  staffId?: number;
}

// ===============================================
// STOCK RESERVE DTOs (TAMBAHKAN DI AKHIR FILE)
// ===============================================

export interface StockReservationItemDTO {
  transactionId: number;
  ingredientId: number;
  ingredientName: string;
  quantity: number;
}

export interface InsufficientStockItemDTO {
  ingredientId: number;
  ingredientName: string;
  required: number;
  available: number;
}

export interface ReserveStockResponseDTO {
  success: boolean;
  orderId: number;
  reservations?: StockReservationItemDTO[];
  insufficientIngredients?: InsufficientStockItemDTO[];
  expiresAt?: Date;
}

export interface ReserveSummaryDTO {
  orderId: number;
  totalReserves: number;
  activeReserves: number;
  convertedReserves: number;
  releasedReserves: number;
}
