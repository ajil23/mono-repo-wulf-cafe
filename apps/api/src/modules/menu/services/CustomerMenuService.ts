import { inject, injectable } from "tsyringe";
import { MenuItemService } from "./MenuItemService";
import { MenuRepository } from "../repositories/MenuRepository";
import { MenuCategoryRepository } from "../repositories/MenuCategoryRepository";
import { MenuMapper } from "../mappers/MenuMapper";
import {
  CustomerMenuCategoryDTO,
  CustomerMenuItemDTO,
  MenuItemDetailDTO,
} from "../dtos/MenuDTOs";
import { ValidationError, NotFoundError } from "../../../common/errors";

@injectable()
export class CustomerMenuService {
  constructor(
    @inject(MenuCategoryRepository)
    private menuCategoryRepository: MenuCategoryRepository,
    @inject(MenuRepository) private menuRepository: MenuRepository,
    @inject(MenuItemService) private menuItemService: MenuItemService
  ) {}

  // ===============================================
  // CUSTOMER-FACING FEATURES
  // ===============================================

  // CUSTOMER FEATURE: Primary entry point after QR scan - "User scan menu"
  // Flow: User scan QR -> getCustomerMenu() -> displays all categories with items and prices
  async getCustomerMenu(): Promise<CustomerMenuCategoryDTO[]> {
    const categories = await this.menuCategoryRepository.findAllWithItems();
    return MenuMapper.toCustomerMenuCategoryDTOs(categories);
  }

  // CUSTOMER FEATURE: Category navigation - "User pilih kategori tertentu"
  // Flow: Customer clicks category -> shows items in that category
  async getMenuItemsByCategory(
    categorySlug: string
  ): Promise<CustomerMenuItemDTO[]> {
    const category = await this.menuCategoryRepository.findBySlug(categorySlug);
    if (!category) throw new NotFoundError("Menu Category", categorySlug);

    const menuItems = await this.menuRepository.findByCategorySlug(
      categorySlug
    );
    return MenuMapper.toCustomerMenuItemDTOs(menuItems);
  }

  // CUSTOMER FEATURE: Item detail view - "User pilih menu dan tampilkan harga"
  // Flow: Customer clicks menu item -> shows detailed info with ingredients and availability
  async getMenuItemDetailForCustomer(
    itemId: number
  ): Promise<MenuItemDetailDTO> {
    return await this.menuItemService.getMenuItemDetail(itemId);
  }

  // CUSTOMER FEATURE: Search functionality - "Customer search menu by name"
  async searchMenuItems(
    query: string,
    categorySlug?: string
  ): Promise<CustomerMenuItemDTO[]> {
    // Business rule validation using built-in String methods
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new ValidationError("Search query is required and cannot be empty");
    }

    // Validate minimum query length to prevent overly broad searches
    if (query.trim().length < 2) {
      throw new ValidationError(
        "Search query must be at least 2 characters long"
      );
    }

    const menuItems = await this.menuRepository.searchMenuItems(
      query.trim(),
      categorySlug
    );
    return MenuMapper.toCustomerMenuItemDTOs(menuItems);
  }

  // CUSTOMER FEATURE: Get popular/featured items - for homepage display
  async getFeaturedMenuItems(
    limit: number = 10
  ): Promise<CustomerMenuItemDTO[]> {
    const menuItems = await this.menuRepository.findFeaturedItems(limit);
    return MenuMapper.toCustomerMenuItemDTOs(menuItems);
  }

  // CUSTOMER FEATURE: Get items by price range - filtering capability
  async getMenuItemsByPriceRange(
    minPrice: number,
    maxPrice: number,
    categorySlug?: string
  ): Promise<CustomerMenuItemDTO[]> {
    const menuItems = await this.menuRepository.findByPriceRange(
      minPrice,
      maxPrice,
      categorySlug
    );
    return MenuMapper.toCustomerMenuItemDTOs(menuItems);
  }

  // ===============================================
  // INTEGRATION & VALIDATION INTERFACES
  // ===============================================

  // CUSTOMER FEATURE: Menu item existence validation - validates items exist in menu
  // Flow: Order validation -> check if all menu items exist -> proceed with availability check
  async validateMenuItemsExist(itemIds: number[]): Promise<{
    existingItems: MenuItemDetailDTO[];
    notFoundItems: number[];
  }> {
    // Business rule validation using built-in JavaScript Array methods
    if (!Array.isArray(itemIds)) {
      throw new ValidationError("itemIds must be an array");
    }

    if (itemIds.length === 0) {
      throw new ValidationError(
        "At least one item must be provided for validation"
      );
    }

    // Validate all itemIds are valid numbers using built-in Number validation
    const invalidIds = itemIds.filter((id) => !Number.isInteger(id) || id <= 0);
    if (invalidIds.length > 0) {
      throw new ValidationError(`Invalid item IDs: ${invalidIds.join(", ")}`);
    }

    const items = await this.menuRepository.findByIdsWithIngredients(itemIds);
    const existingIds = items.map((item) => item.id);
    const notFoundIds = itemIds.filter((id) => !existingIds.includes(id));

    const existingItems = await Promise.all(
      existingIds.map((id) => this.menuItemService.getMenuItemDetail(id))
    );

    return {
      existingItems,
      notFoundItems: notFoundIds,
    };
  }

  // CUSTOMER FEATURE: Check single item details - for real-time menu information
  async checkSingleItemDetails(itemId: number): Promise<{
    item: MenuItemDetailDTO;
    hasIngredients: boolean;
    ingredientNames: string[];
  }> {
    const item = await this.menuItemService.getMenuItemDetail(itemId);

    // Return pure menu information without stock availability concerns
    return {
      item,
      hasIngredients: item.ingredients.length > 0,
      ingredientNames: item.ingredients.map((ing) => ing.name),
    };
  }

  // INTEGRATION INTERFACE: Generic method untuk cross-module data sharing
  // This method provides clean menu data that can be consumed by any module
  async getMenuItemsBasicInfo(itemIds: number[]): Promise<
    {
      id: number;
      name: string;
      price: string;
      estimatedPrepMinutes: number | null;
      category: { id: number; name: string; slug: string } | null;
      ingredients: {
        id: number;
        name: string;
        qty: number;
        unit: string;
      }[];
    }[]
  > {
    const items = await this.menuRepository.findByIdsWithIngredients(itemIds);

    return items.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price.toString(),
      estimatedPrepMinutes: item.estimatedPrepMinutes ?? null,
      category: item.category
        ? {
            id: item.category.id,
            name: item.category.name,
            slug: item.category.slug,
          }
        : null,
      ingredients: item.ingredients.map((ing: any) => ({
        id: ing.ingredient.id,
        name: ing.ingredient.name,
        qty: ing.qty,
        unit: ing.ingredient.unit,
      })),
    }));
  }

  // INTEGRATION INTERFACE: Pure ingredient requirements for order processing
  // This method provides ingredient requirements without stock availability calculation
  async getMenuItemIngredientRequirements(itemIds: number[]): Promise<
    {
      itemId: number;
      name: string;
      ingredientRequirements: {
        ingredientId: number;
        name: string;
        requiredQuantity: number;
        unit: string;
      }[];
    }[]
  > {
    const menuItems = await this.menuRepository.findByIdsWithIngredients(
      itemIds
    );

    return menuItems.map((item) => ({
      itemId: item.id,
      name: item.name,
      ingredientRequirements: item.ingredients.map((ing: any) => ({
        ingredientId: ing.ingredient.id,
        name: ing.ingredient.name,
        requiredQuantity: ing.qty,
        unit: ing.ingredient.unit,
      })),
    }));
  }

  // INTEGRATION INTERFACE: Menu items affected by specific ingredients
  // Used by integration services to determine menu impact from ingredient changes
  async getMenuItemsAffectedByIngredients(ingredientIds: number[]): Promise<
    {
      itemId: number;
      name: string;
      categoryName: string | null;
      affectedIngredients: {
        id: number;
        name: string;
        requiredQuantity: number;
      }[];
    }[]
  > {
    const menuItems = await this.menuRepository.findMenuItemsByIngredientIds(
      ingredientIds
    );

    return menuItems.map((item) => ({
      itemId: item.id,
      name: item.name,
      categoryName: item.category?.name || null,
      affectedIngredients: item.ingredients
        .filter((ing: any) => ingredientIds.includes(ing.ingredient.id))
        .map((ing: any) => ({
          id: ing.ingredient.id,
          name: ing.ingredient.name,
          requiredQuantity: ing.qty,
        })),
    }));
  }
}
