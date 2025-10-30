// lib/api/inventory.api.ts
import { apiClient } from "./client";
import type {
  InventoryIngredient,
  CreateIngredient,
  UpdateIngredient,
  StockTransaction,
  CreateStockTransaction,
  StockAdjustment,
  IngredientStockStatus,
  LowStockAlert,
  InventoryPagination,
  IngredientFilters,
  StockTransactionFilters,
} from "@wulfcafe/shared";

export const inventoryApi = {
  // ========================================
  // INGREDIENT MANAGEMENT
  // ========================================

  /**
   * Get All Ingredients
   * GET /api/inventory/ingredients
   */
  async getAllIngredients(params?: {
    page?: number;
    limit?: number;
    filters?: IngredientFilters;
  }): Promise<InventoryPagination<InventoryIngredient>> {
    const response = await apiClient.get<
      InventoryPagination<InventoryIngredient>
    >("/inventory/ingredients", {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 20,
        ...params?.filters,
      },
      useCache: false,
    });
    return response.data;
  },

  /**
   * Get Ingredient by ID
   * GET /api/inventory/ingredients/:id
   */
  async getIngredientById(id: number): Promise<InventoryIngredient> {
    const response = await apiClient.get<InventoryIngredient>(
      `/inventory/ingredients/${id}`,
      { useCache: false }
    );
    return response.data;
  },

  /**
   * Create Ingredient
   * POST /api/inventory/ingredients
   */
  async createIngredient(data: CreateIngredient): Promise<InventoryIngredient> {
    const response = await apiClient.post<InventoryIngredient>(
      "/inventory/ingredients",
      data
    );
    return response.data;
  },

  /**
   * Update Ingredient
   * PUT /api/inventory/ingredients/:id
   */
  async updateIngredient(
    id: number,
    data: UpdateIngredient
  ): Promise<InventoryIngredient> {
    const response = await apiClient.put<InventoryIngredient>(
      `/inventory/ingredients/${id}`,
      data
    );
    return response.data;
  },

  /**
   * Delete Ingredient
   * DELETE /api/inventory/ingredients/:id
   */
  async deleteIngredient(id: number): Promise<void> {
    await apiClient.delete(`/inventory/ingredients/${id}`);
  },

  // ========================================
  // STOCK STATUS & MONITORING
  // ========================================

  /**
   * Get All Ingredients with Stock Status
   * GET /api/inventory/status/ingredients
   */
  async getAllIngredientsWithStatus(): Promise<IngredientStockStatus[]> {
    const response = await apiClient.get<IngredientStockStatus[]>(
      "/inventory/status/ingredients",
      { useCache: false }
    );
    return response.data;
  },

  /**
   * Get Low Stock Alerts
   * GET /api/inventory/alerts/low-stock
   */
  async getLowStockAlerts(): Promise<LowStockAlert[]> {
    const response = await apiClient.get<LowStockAlert[]>(
      "/inventory/alerts/low-stock",
      { useCache: false }
    );
    return response.data;
  },

  /**
   * Get Out of Stock Ingredients
   * GET /api/inventory/status/out-of-stock
   */
  async getOutOfStockIngredients(): Promise<InventoryIngredient[]> {
    const response = await apiClient.get<InventoryIngredient[]>(
      "/inventory/status/out-of-stock",
      { useCache: false }
    );
    return response.data;
  },

  // ========================================
  // STOCK TRANSACTIONS
  // ========================================

  /**
   * Get All Stock Transactions
   * GET /api/inventory/transactions
   */
  async getAllTransactions(
    params?: StockTransactionFilters & {
      page?: number;
      limit?: number;
    }
  ): Promise<InventoryPagination<StockTransaction>> {
    const response = await apiClient.get<InventoryPagination<StockTransaction>>(
      "/inventory/transactions",
      {
        params: {
          page: params?.page || 1,
          limit: params?.limit || 20,
          // Flatten all filter properties directly
          ingredientId: params?.ingredientId,
          dateFrom: params?.dateFrom,
          dateTo: params?.dateTo,
          changeType: params?.changeType,
          reasonContains: params?.reasonContains,
          staffId: params?.staffId,
        },
        useCache: false,
      }
    );
    return response.data;
  },

  /**
   * Create Stock Transaction
   * POST /api/inventory/transactions
   */
  async createStockTransaction(
    data: CreateStockTransaction
  ): Promise<StockTransaction> {
    const response = await apiClient.post<StockTransaction>(
      "/inventory/transactions",
      data
    );
    return response.data;
  },

  /**
   * Adjust Stock
   * POST /api/inventory/stock/adjust
   */
  async adjustStock(data: StockAdjustment): Promise<StockTransaction> {
    const response = await apiClient.post<StockTransaction>(
      "/inventory/stock/adjust",
      data
    );
    return response.data;
  },
};

export default inventoryApi;
