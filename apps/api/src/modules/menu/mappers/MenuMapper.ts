import {
  MenuCategoryResponseDTO,
  MenuItemResponseDTO,
  CustomerMenuCategoryDTO,
  CustomerMenuItemDTO,
  MenuItemDetailDTO,
  IngredientInfoDTO,
  MenuItemForOrderDTO,
  MenuItemIngredientRequirementDTO,
  MenuAvailabilityCheckDTO,
  MenuItemAvailabilityDTO,
} from "../dtos/MenuDTOs";

export class MenuMapper {
  // ===============================================
  // MENU CATEGORY MAPPERS
  // ===============================================

  /**
   * Convert MenuCategory entity to response DTO for management interface
   */
  static toMenuCategoryResponseDTO(category: any): MenuCategoryResponseDTO {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      itemsCount: category._count?.items || category.items?.length || undefined,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }

  /**
   * Convert multiple MenuCategory entities to response DTOs
   */
  static toMenuCategoryResponseDTOs(
    categories: any[]
  ): MenuCategoryResponseDTO[] {
    return categories.map((category) =>
      this.toMenuCategoryResponseDTO(category)
    );
  }

  // ===============================================
  // MENU ITEM MAPPERS
  // ===============================================

  /**
   * Convert MenuItem entity to response DTO for management interface
   */
  static toMenuItemResponseDTO(item: any): MenuItemResponseDTO {
    return {
      id: item.id,
      name: item.name,
      price: item.price,
      sku: item.sku || undefined,
      description: item.description || undefined,
      categoryId: item.categoryId || undefined,
      category: item.category
        ? {
            id: item.category.id,
            name: item.category.name,
            slug: item.category.slug,
          }
        : undefined,
      image3dUrl: item.image3dUrl || undefined,
      estimatedPrepMinutes: item.estimatedPrepMinutes || undefined,
      videoUrl: item.videoUrl || undefined,
      nutrition: item.nutrition || undefined,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  /**
   * Convert multiple MenuItem entities to response DTOs
   */
  static toMenuItemResponseDTOs(items: any[]): MenuItemResponseDTO[] {
    return items.map((item) => this.toMenuItemResponseDTO(item));
  }

  // ===============================================
  // CUSTOMER-FACING MAPPERS
  // ===============================================

  /**
   * Convert MenuCategory with items for customer menu display
   * Used in customer menu scanning workflow
   */
  static toCustomerMenuCategoryDTO(category: any): CustomerMenuCategoryDTO {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      items: category.items
        ? category.items.map((item: any) => this.toCustomerMenuItemDTO(item))
        : [],
    };
  }

  /**
   * Convert MenuItem for customer view - focused on ordering information
   * Includes ingredient information for dietary considerations
   */
  static toCustomerMenuItemDTO(item: any): CustomerMenuItemDTO {
    return {
      id: item.id,
      name: item.name,
      price: item.price,
      description: item.description || undefined,
      image3dUrl: item.image3dUrl || undefined,
      videoUrl: item.videoUrl || undefined,
      estimatedPrepMinutes: item.estimatedPrepMinutes || undefined,
      nutrition: item.nutrition || undefined,
      ingredients: item.ingredients
        ? item.ingredients.map((ing: any) =>
            this.toIngredientInfoDTO(ing, false)
          )
        : undefined,
    };
  }

  /**
   * Convert multiple MenuCategory with items for customer view
   */
  static toCustomerMenuCategoryDTOs(
    categories: any[]
  ): CustomerMenuCategoryDTO[] {
    return categories.map((category) =>
      this.toCustomerMenuCategoryDTO(category)
    );
  }

  /**
   * Convert multiple MenuItem for customer view
   */
  static toCustomerMenuItemDTOs(items: any[]): CustomerMenuItemDTO[] {
    return items.map((item) => this.toCustomerMenuItemDTO(item));
  }

  // ===============================================
  // DETAILED MANAGEMENT MAPPERS
  // ===============================================

  /**
   * Convert MenuItem with detailed ingredient info including stock availability
   * Used for management interface and availability checking
   */
  static toMenuItemDetailDTO(item: any): MenuItemDetailDTO {
    const ingredients: IngredientInfoDTO[] = item.ingredients
      ? item.ingredients.map((ing: any) => this.toIngredientInfoDTO(ing, true))
      : [];

    // Calculate overall availability based on ingredient stock
    const isAvailable =
      ingredients.length === 0 ||
      ingredients.every((ing) => ing.isAvailable !== false);

    return {
      ...this.toMenuItemResponseDTO(item),
      ingredients,
      isAvailable,
    };
  }

  /**
   * Convert multiple MenuItem with detailed ingredient info
   */
  static toMenuItemDetailDTOs(items: any[]): MenuItemDetailDTO[] {
    return items.map((item) => this.toMenuItemDetailDTO(item));
  }

  // ===============================================
  // INGREDIENT MAPPERS
  // ===============================================

  /**
   * Convert MenuItemIngredient relation to IngredientInfoDTO
   * includeStock parameter determines whether to include availability calculation
   */
  private static toIngredientInfoDTO(
    ingredientRelation: any,
    includeStock: boolean = false
  ): IngredientInfoDTO {
    const ingredient = ingredientRelation.ingredient;

    const baseInfo: IngredientInfoDTO = {
      id: ingredient.id,
      name: ingredient.name,
      unit: ingredient.unit,
      qty: ingredientRelation.qty,
    };

    if (includeStock) {
      baseInfo.currentStock = ingredient.currentStock;
      baseInfo.isAvailable = ingredient.currentStock >= ingredientRelation.qty;
    }

    return baseInfo;
  }

  // ===============================================
  // CROSS-MODULE INTEGRATION MAPPERS
  // ===============================================

  /**
   * Convert MenuItem to clean format for cross-module data sharing
   * Used by order module to get menu data without tight coupling
   */
  static toMenuItemForOrderDTO(item: any): MenuItemForOrderDTO {
    return {
      id: item.id,
      name: item.name,
      price: item.price.toString(), // Convert Decimal to string to avoid serialization issues
      estimatedPrepMinutes: item.estimatedPrepMinutes || undefined,
      category: item.category
        ? {
            id: item.category.id,
            name: item.category.name,
            slug: item.category.slug,
          }
        : null,
      ingredients: item.ingredients
        ? item.ingredients.map((ing: any) => ({
            id: ing.ingredient.id,
            name: ing.ingredient.name,
            qty: ing.qty,
            unit: ing.ingredient.unit,
          }))
        : [],
    };
  }

  /**
   * Convert multiple MenuItem to cross-module format
   */
  static toMenuItemForOrderDTOs(items: any[]): MenuItemForOrderDTO[] {
    return items.map((item) => this.toMenuItemForOrderDTO(item));
  }

  /**
   * Convert MenuItem to ingredient requirement format
   * Used for inventory calculations without exposing stock data
   */
  static toMenuItemIngredientRequirementDTO(
    item: any
  ): MenuItemIngredientRequirementDTO {
    return {
      itemId: item.id,
      name: item.name,
      ingredients: item.ingredients
        ? item.ingredients.map((ing: any) => ({
            ingredientId: ing.ingredient.id,
            qty: ing.qty,
          }))
        : [],
    };
  }

  /**
   * Convert multiple MenuItem to ingredient requirement format
   */
  static toMenuItemIngredientRequirementDTOs(
    items: any[]
  ): MenuItemIngredientRequirementDTO[] {
    return items.map((item) => this.toMenuItemIngredientRequirementDTO(item));
  }

  // ===============================================
  // AVAILABILITY AND VALIDATION MAPPERS
  // ===============================================

  /**
   * Convert availability check results to structured DTO
   * Used for pre-order validation workflow
   */
  static toMenuAvailabilityCheckDTO(
    availableItems: MenuItemDetailDTO[],
    unavailableItems: MenuItemDetailDTO[]
  ): MenuAvailabilityCheckDTO {
    return {
      availableItems,
      unavailableItems,
      allAvailable: unavailableItems.length === 0,
    };
  }

  /**
   * Convert single item availability check to structured DTO
   */
  static toMenuItemAvailabilityDTO(
    item: MenuItemDetailDTO,
    unavailableIngredients: string[]
  ): MenuItemAvailabilityDTO {
    return {
      item,
      isAvailable: item.isAvailable,
      unavailableIngredients,
    };
  }

  // ===============================================
  // UTILITY MAPPERS
  // ===============================================

  /**
   * Convert raw database count result to simple number
   * Used for pagination and statistics
   */
  static toCountResult(
    result: { count?: number; _count?: any } | number
  ): number {
    if (typeof result === "number") return result;
    return result.count || result._count || 0;
  }

  /**
   * Create pagination metadata object
   * Standardizes pagination response format across the application
   */
  static createPaginationMeta(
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
}
