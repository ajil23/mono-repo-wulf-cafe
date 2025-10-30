import { apiClient } from "./client";
import type {
  MenuCategory,
  MenuItem,
  MenuItemAvailability,
  MenuItemDetail,
  MenuValidationResult,
  NutritionData,
} from "@wulfcafe/shared";

export const menuApi = {
  /**
   * Get customer menu - Primary menu endpoint after QR scan
   * GET /api/menu/customer
   */
  async getCustomerMenu(): Promise<MenuCategory[]> {
    const response = await apiClient.get<MenuCategory[]>("/menu/customer", {
      useCache: true,
    });

    return response.data;
  },

  /**
   * Get menu items by category
   * GET /api/menu/customer/category/:categorySlug
   */
  async getMenuItemsByCategory(categorySlug: string): Promise<MenuItem[]> {
    const response = await apiClient.get<MenuItem[]>(
      `/menu/customer/category/${categorySlug}`,
      { useCache: true }
    );

    return response.data;
  },

  /**
   * Get menu item detail
   * GET /api/menu/customer/item/:itemId
   */
  async getMenuItemDetail(itemId: number): Promise<MenuItemDetail> {
    const response = await apiClient.get<MenuItemDetail>(
      `/menu/customer/item/${itemId}`,
      { useCache: true }
    );

    return response.data;
  },

  /**
   * Validate items for order - Pre-order validation
   * POST /api/menu/customer/validate
   */
  async validateItemsForOrder(
    itemIds: number[]
  ): Promise<MenuValidationResult> {
    const response = await apiClient.post<MenuValidationResult>(
      "/menu/customer/validate",
      { itemIds },
      { timeout: 10000 }
    );

    return response.data;
  },

  /**
   * Search menu items
   * GET /api/menu/customer/search?query=latte
   */
  async searchMenuItems(
    query: string,
    categorySlug?: string
  ): Promise<MenuItem[]> {
    const response = await apiClient.get<MenuItem[]>("/menu/customer/search", {
      params: { query, categorySlug },
      useCache: true,
    });

    return response.data;
  },

  /**
   * Get featured menu items
   * GET /api/menu/customer/featured?limit=10
   */
  async getFeaturedMenuItems(limit: number = 10): Promise<MenuItem[]> {
    const response = await apiClient.get<MenuItem[]>(
      "/menu/customer/featured",
      {
        params: { limit },
        useCache: true,
      }
    );

    return response.data;
  },

  /**
   * Check single item availability
   * GET /api/menu/customer/availability/:itemId
   */
  async checkItemAvailability(itemId: number): Promise<MenuItemAvailability> {
    const response = await apiClient.get<MenuItemAvailability>(
      `/menu/customer/availability/${itemId}`,
      { useCache: false } // Real-time availability
    );

    return response.data;
  },

  // ========================================
  // ADMIN MENU MANAGEMENT (NEW)
  // ========================================

  /**
   * Get All Menu Items (for admin management)
   * GET /api/menu/items?page=1&limit=100
   */
  async getAllMenuItems(params?: {
    page?: number;
    limit?: number;
    categoryId?: number;
  }): Promise<{
    data: MenuItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const response = await apiClient.get<{
      data: MenuItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>("/menu/items", {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 100,
        categoryId: params?.categoryId,
      },
      useCache: false,
    });
    return response.data;
  },

  /**
   * Get Menu Item by ID (for admin)
   * GET /api/menu/items/:itemId
   */
  async getMenuItemById(itemId: number): Promise<MenuItem> {
    const response = await apiClient.get<MenuItem>(`/menu/items/${itemId}`, {
      useCache: false,
    });
    return response.data;
  },

  /**
   * Create Menu Item
   * POST /api/menu/items
   */
  async createMenuItem(data: {
    name: string;
    categoryId: number;
    price: number;
    description?: string;
    estimatedPrepMinutes?: number;
    sku?: string;
    image3dUrl?: string; // ACTIVE: Backend support
    videoUrl?: string; // PLACEHOLDER: Uncomment when backend ready
    nutritionInfo?: NutritionData | null; // PLACEHOLDER: JSON string, uncomment when backend ready
  }): Promise<MenuItem> {
    const response = await apiClient.post<MenuItem>("/menu/items", data);
    return response.data;
  },

  /**
   * Update Menu Item
   * PUT /api/menu/items/:itemId
   */
  async updateMenuItem(
    itemId: number,
    data: {
      name?: string;
      categoryId?: number;
      price?: number;
      description?: string;
      estimatedPrepMinutes?: number;
      image3dUrl?: string; // ACTIVE: Backend support
      videoUrl?: string; // PLACEHOLDER: Uncomment when backend ready
      nutritionInfo?: NutritionData | null; // PLACEHOLDER: JSON string, uncomment when backend ready
    }
  ): Promise<MenuItem> {
    const response = await apiClient.put<MenuItem>(
      `/menu/items/${itemId}`,
      data
    );
    return response.data;
  },

  /**
   * Delete Menu Item
   * DELETE /api/menu/items/:itemId
   */
  async deleteMenuItem(itemId: number): Promise<void> {
    await apiClient.delete(`/menu/items/${itemId}`);
  },

  // ========================================
  // CATEGORY MANAGEMENT (ENHANCED)
  // ========================================

  /**
   * Get All Categories
   * GET /api/menu/categories
   */
  async getAllCategories(): Promise<MenuCategory[]> {
    const response = await apiClient.get<{
      data: MenuCategory[];
      total: number;
      page: number;
      limit: number;
    }>("/menu/categories", {
      params: { page: 1, limit: 100 },
      useCache: false,
    });

    // Handle nested response from backend
    return response.data.data || response.data;
  },

  /**
   * Create Category
   * POST /api/menu/categories
   */
  async createCategory(data: {
    name: string;
    slug: string;
  }): Promise<MenuCategory> {
    const response = await apiClient.post<MenuCategory>(
      "/menu/categories",
      data
    );
    return response.data;
  },

  /**
   * Update Category (NEW)
   * PUT /api/menu/categories/:categoryId
   */
  async updateCategory(
    categoryId: number,
    data: {
      name: string;
      slug: string;
    }
  ): Promise<MenuCategory> {
    const response = await apiClient.put<MenuCategory>(
      `/menu/categories/${categoryId}`,
      data
    );
    return response.data;
  },

  /**
   * Delete Category
   * DELETE /api/menu/categories/:categoryId
   *
   * Backend validates:
   * - Cannot delete if category has menu items
   * - Returns 400 error with descriptive message
   */
  async deleteCategory(categoryId: number): Promise<void> {
    await apiClient.delete(`/menu/categories/${categoryId}`);
  },

  // ========================================
  // INGREDIENT MANAGEMENT FOR MENU ITEMS
  // ========================================

  /**
   * Add Ingredients to Menu Item
   * POST /api/menu/items/:itemId/ingredients
   */
  async addMenuItemIngredients(
    itemId: number,
    ingredients: Array<{ ingredientId: number; qty: number }>
  ): Promise<void> {
    await apiClient.post(`/menu/items/${itemId}/ingredients`, { ingredients });
  },

  /**
   * Remove Ingredient from Menu Item
   * DELETE /api/menu/items/:itemId/ingredients/:ingredientId
   */
  async removeMenuItemIngredient(
    itemId: number,
    ingredientId: number
  ): Promise<void> {
    await apiClient.delete(`/menu/items/${itemId}/ingredients/${ingredientId}`);
  },
};

export default menuApi;
