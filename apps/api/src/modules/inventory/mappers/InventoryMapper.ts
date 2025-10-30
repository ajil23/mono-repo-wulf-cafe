import {
  IngredientResponseDTO,
  StockTransactionResponseDTO,
  IngredientStockStatusDTO,
  LowStockAlertDTO,
  StockMovementReportDTO,
  IngredientAvailabilityDTO,
  MenuItemIngredientCheckDTO,
  ReserveStockResponseDTO,
  ReserveSummaryDTO,
  StockReservationItemDTO,
} from "../dtos/InventoryDTOs";

export class InventoryMapper {
  // ===============================================
  // INGREDIENT MAPPERS
  // ===============================================

  /**
   * Convert Ingredient entity to response DTO for management interface
   */
  static toIngredientResponseDTO(ingredient: any): IngredientResponseDTO {
    return {
      id: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      currentStock: ingredient.currentStock,
      lowStockAlert: ingredient.lowStockAlert || undefined,
      createdAt: ingredient.createdAt,
      updatedAt: ingredient.updatedAt,
    };
  }

  /**
   * Convert multiple Ingredient entities to response DTOs
   */
  static toIngredientResponseDTOs(ingredients: any[]): IngredientResponseDTO[] {
    return ingredients.map((ingredient) =>
      this.toIngredientResponseDTO(ingredient)
    );
  }

  /**
   * Convert Ingredient to stock status DTO with availability information
   */
  static toIngredientStockStatusDTO(ingredient: any): IngredientStockStatusDTO {
    const baseData = this.toIngredientResponseDTO(ingredient);

    // Determine stock status based on current stock and alert threshold
    let stockStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";

    if (baseData.currentStock <= 0) {
      stockStatus = "OUT_OF_STOCK";
    } else if (
      baseData.lowStockAlert &&
      baseData.currentStock <= baseData.lowStockAlert
    ) {
      stockStatus = "LOW_STOCK";
    } else {
      stockStatus = "AVAILABLE";
    }

    return {
      ...baseData,
      stockStatus,
      usageCount: ingredient.menuLinks?.length || 0,
    };
  }

  /**
   * Convert multiple ingredients to stock status DTOs
   */
  static toIngredientStockStatusDTOs(
    ingredients: any[]
  ): IngredientStockStatusDTO[] {
    return ingredients.map((ingredient) =>
      this.toIngredientStockStatusDTO(ingredient)
    );
  }

  // ===============================================
  // STOCK TRANSACTION MAPPERS
  // ===============================================

  /**
   * Convert StockTransaction entity to response DTO
   */
  static toStockTransactionResponseDTO(
    transaction: any
  ): StockTransactionResponseDTO {
    return {
      id: transaction.id,
      ingredientId: transaction.ingredientId,
      ingredient: {
        id: transaction.ingredient.id,
        name: transaction.ingredient.name,
        unit: transaction.ingredient.unit,
      },
      change: transaction.change,
      reason: transaction.reason || undefined,
      refOrderItemIds:
        transaction.orderItems?.map((oi: any) => oi.orderItemId) || [],
      createdByStaffId: transaction.createdByStaffId || undefined,
      createdAt: transaction.createdAt,
    };
  }

  /**
   * Convert multiple StockTransaction entities to response DTOs
   */
  static toStockTransactionResponseDTOs(
    transactions: any[]
  ): StockTransactionResponseDTO[] {
    return transactions.map((transaction) =>
      this.toStockTransactionResponseDTO(transaction)
    );
  }

  // ===============================================
  // ALERT AND MONITORING MAPPERS
  // ===============================================

  /**
   * Convert ingredient with low stock to alert DTO
   * Includes affected menu items for business impact assessment
   */
  static toLowStockAlertDTO(ingredient: any): LowStockAlertDTO {
    const affectedMenuItems =
      ingredient.menuLinks?.map((link: any) => ({
        id: link.menuItem.id,
        name: link.menuItem.name,
        category: link.menuItem.category?.name,
      })) || [];

    return {
      ingredient: this.toIngredientResponseDTO(ingredient),
      currentStock: ingredient.currentStock,
      alertThreshold: ingredient.lowStockAlert || 0,
      affectedMenuItems,
    };
  }

  /**
   * Convert multiple ingredients to low stock alert DTOs
   */
  static toLowStockAlertDTOs(ingredients: any[]): LowStockAlertDTO[] {
    return ingredients.map((ingredient) => this.toLowStockAlertDTO(ingredient));
  }

  // ===============================================
  // REPORTING MAPPERS
  // ===============================================

  /**
   * Convert stock movement data to report DTO
   * Aggregates transactions for comprehensive stock analysis
   */
  static toStockMovementReportDTO(
    ingredient: any,
    transactions: any[],
    openingStock: number
  ): StockMovementReportDTO {
    // Calculate stock movements using built-in array methods
    const stockIn = transactions
      .filter((t) => t.change > 0)
      .reduce((sum, t) => sum + t.change, 0);

    const stockOut = Math.abs(
      transactions
        .filter((t) => t.change < 0)
        .reduce((sum, t) => sum + t.change, 0)
    );

    const closingStock = openingStock + stockIn - stockOut;

    return {
      ingredientId: ingredient.id,
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      openingStock,
      stockIn,
      stockOut,
      closingStock,
      transactions: this.toStockTransactionResponseDTOs(transactions),
    };
  }

  // ===============================================
  // AVAILABILITY CHECKING MAPPERS
  // ===============================================

  /**
   * Convert ingredient availability check result to DTO
   * Used for menu item availability validation
   */
  static toIngredientAvailabilityDTO(
    ingredient: any,
    requiredQuantity: number
  ): IngredientAvailabilityDTO {
    const isAvailable = ingredient.currentStock >= requiredQuantity;
    const shortfall = isAvailable
      ? undefined
      : requiredQuantity - ingredient.currentStock;

    return {
      ingredientId: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      currentStock: ingredient.currentStock,
      requiredQuantity,
      isAvailable,
      shortfall,
    };
  }

  /**
   * Convert menu item ingredient check to structured DTO
   * Aggregates ingredient availability for complete menu item assessment
   */
  static toMenuItemIngredientCheckDTO(
    menuItemId: number,
    menuItemName: string,
    ingredientChecks: IngredientAvailabilityDTO[]
  ): MenuItemIngredientCheckDTO {
    const isFullyAvailable = ingredientChecks.every(
      (check) => check.isAvailable
    );

    return {
      menuItemId,
      menuItemName,
      ingredients: ingredientChecks,
      isFullyAvailable,
    };
  }

  // ===============================================
  // UTILITY MAPPERS
  // ===============================================

  /**
   * Create pagination metadata for inventory responses
   */
  static createInventoryPaginationMeta(
    total: number,
    page: number,
    limit: number
  ): {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  } {
    const totalPages = Math.ceil(total / limit);

    return {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  /**
   * Group transactions by reason for basic analysis
   */
  static groupTransactionsByReason(
    transactions: any[]
  ): Record<string, StockTransactionResponseDTO[]> {
    const grouped: Record<string, StockTransactionResponseDTO[]> = {};

    const mappedTransactions =
      this.toStockTransactionResponseDTOs(transactions);

    for (const transaction of mappedTransactions) {
      const reason = transaction.reason || "No reason specified";
      if (!grouped[reason]) {
        grouped[reason] = [];
      }
      grouped[reason].push(transaction);
    }

    return grouped;
  }

  // ===============================================
  // STOCK RESERVE MAPPERS
  // ===============================================

  /**
   * Convert reserve stock result to response DTO
   */
  static toReserveStockResponseDTO(
    orderId: number,
    success: boolean,
    reservations?: any[],
    insufficientIngredients?: any[],
    expiresAt?: Date
  ): ReserveStockResponseDTO {
    return {
      success,
      orderId,
      reservations: reservations?.map((r) => ({
        transactionId: r.transactionId || r.id,
        ingredientId: r.ingredientId,
        ingredientName: r.ingredientName || r.ingredient?.name,
        quantity: r.quantity || Math.abs(r.change),
      })),
      insufficientIngredients: insufficientIngredients?.map((i) => ({
        ingredientId: i.ingredientId,
        ingredientName: i.ingredientName,
        required: i.required,
        available: i.available,
      })),
      expiresAt,
    };
  }

  /**
   * Convert reserve summary to DTO
   */
  static toReserveSummaryDTO(
    orderId: number,
    summary: {
      totalReserves: number;
      activeReserves: number;
      convertedReserves: number;
      releasedReserves: number;
    }
  ): ReserveSummaryDTO {
    return {
      orderId,
      ...summary,
    };
  }

  /**
   * Map stock reserve transactions to reservation items
   */
  static toStockReservationItemDTOs(
    transactions: any[]
  ): StockReservationItemDTO[] {
    return transactions.map((t) => ({
      transactionId: t.id,
      ingredientId: t.ingredientId,
      ingredientName: t.ingredient?.name || "Unknown",
      quantity: Math.abs(t.change),
    }));
  }
}
