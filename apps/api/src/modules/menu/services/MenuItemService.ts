import { inject, injectable } from "tsyringe";
import { MenuRepository } from "../repositories/MenuRepository";
import { MenuCategoryRepository } from "../repositories/MenuCategoryRepository";
import { MenuMapper } from "../mappers/MenuMapper";
import {
  CreateMenuItemDTO,
  MenuItemResponseDTO,
  MenuItemDetailDTO,
  MenuItemIngredientDTO,
} from "../dtos/MenuDTOs";
import DatabaseService from "../../../config/db";
import {
  ConflictError,
  NotFoundError,
  BusinessLogicError,
  ValidationError,
} from "../../../common/errors";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import { MenuIngredientsChangedEvent } from "../events/MenuEvents";
import logger from "../../../common/utils/logger";

@injectable()
export class MenuItemService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(MenuRepository) private menuRepository: MenuRepository,
    @inject(MenuCategoryRepository)
    private menuCategoryRepository: MenuCategoryRepository,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // CORE ITEM MANAGEMENT
  // ===============================================

  async createMenuItem(data: CreateMenuItemDTO): Promise<MenuItemResponseDTO> {
    if (!data.name?.trim()) {
      throw new ValidationError("Name must not be empty");
    }

    if (data.price === undefined || data.price === null) {
      throw new ValidationError("Price is required");
    }

    if (data.price <= 0) {
      throw new ValidationError("Price must be greater than 0");
    }

    if (data.videoUrl) {
      this.validateVideoUrl(data.videoUrl);
    }

    if (data.nutrition) {
      this.validateNutrition(data.nutrition);
    }

    return await this.databaseService.transaction(async (tx) => {
      if (data.categoryId) {
        const category = await this.menuCategoryRepository.findById(
          data.categoryId,
          tx
        );
        if (!category) {
          throw new NotFoundError("Menu Category", data.categoryId);
        }
      }

      if (data.sku) {
        const existingItem = await this.menuRepository.findBySku(data.sku, tx);
        if (existingItem) {
          throw new ConflictError(
            `Menu item with SKU '${data.sku}' already exists`
          );
        }
      }

      const menuItem = await this.menuRepository.create(data, tx);
      return MenuMapper.toMenuItemResponseDTO(menuItem);
    });
  }

  async getAllMenuItems(
    page: number = 1,
    limit: number = 10,
    categoryId?: number
  ) {
    const result = await this.menuRepository.findAllWithPagination(
      page,
      limit,
      categoryId
    );
    const menuItems = MenuMapper.toMenuItemResponseDTOs(result.data);

    return {
      data: menuItems,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getMenuItemById(itemId: number): Promise<MenuItemResponseDTO> {
    const menuItem = await this.menuRepository.findById(itemId);
    if (!menuItem) throw new NotFoundError("Menu Item", itemId);

    return MenuMapper.toMenuItemResponseDTO(menuItem);
  }

  async getMenuItemDetail(itemId: number): Promise<MenuItemDetailDTO> {
    const menuItem = await this.menuRepository.findByIdWithIngredients(itemId);
    if (!menuItem) throw new NotFoundError("Menu Item", itemId);

    return MenuMapper.toMenuItemDetailDTO(menuItem);
  }

  async updateMenuItem(
    itemId: number,
    data: Partial<CreateMenuItemDTO>
  ): Promise<MenuItemResponseDTO> {
    if (data.videoUrl) {
      this.validateVideoUrl(data.videoUrl);
    }

    if (data.nutrition) {
      this.validateNutrition(data.nutrition);
    }

    return await this.databaseService.transaction(async (tx) => {
      const existingItem = await this.menuRepository.findById(itemId, tx);
      if (!existingItem) throw new NotFoundError("Menu Item", itemId);

      if (data.categoryId && data.categoryId !== existingItem.categoryId) {
        const category = await this.menuCategoryRepository.findById(
          data.categoryId,
          tx
        );
        if (!category)
          throw new NotFoundError("Menu Category", data.categoryId);
      }

      if (data.sku && data.sku !== existingItem.sku) {
        const skuExists = await this.menuRepository.findBySku(data.sku, tx);
        if (skuExists) {
          throw new ConflictError(
            `Menu item with SKU '${data.sku}' already exists`
          );
        }
      }

      const updatedItem = await this.menuRepository.update(itemId, data, tx);
      return MenuMapper.toMenuItemResponseDTO(updatedItem);
    });
  }

  async deleteMenuItem(itemId: number): Promise<void> {
    await this.databaseService.transaction(async (tx) => {
      const menuItem = await this.menuRepository.findById(itemId, tx);
      if (!menuItem) throw new NotFoundError("Menu Item", itemId);

      const pendingOrdersCount = await this.menuRepository.countPendingOrders(
        itemId,
        tx
      );
      if (pendingOrdersCount > 0) {
        throw new BusinessLogicError(
          `Cannot delete menu item with ${pendingOrdersCount} pending orders.`
        );
      }

      await this.menuRepository.delete(itemId, tx);
    });
  }

  // ===============================================
  // ITEM INGREDIENT MANAGEMENT
  // ===============================================

  async addMenuItemIngredients(
    itemId: number,
    ingredients: MenuItemIngredientDTO[]
  ): Promise<MenuItemDetailDTO> {
    if (!Number.isInteger(itemId) || itemId <= 0) {
      throw new ValidationError("Valid menu item ID required");
    }

    // Get current ingredients sebelum changes untuk accurate event data
    const currentItem = await this.menuRepository.findByIdWithIngredients(
      itemId
    );
    const previousRequirements =
      currentItem?.ingredients.map((ing: any) => ({
        ingredientId: ing.ingredient.id,
        quantity: ing.qty,
      })) || [];

    const result = await this.databaseService.transaction(async (tx) => {
      const menuItem = await this.menuRepository.findById(itemId, tx);
      if (!menuItem) throw new NotFoundError("Menu Item", itemId);

      if (!Array.isArray(ingredients)) {
        throw new ValidationError("Ingredients must be an array");
      }

      if (ingredients.length === 0) {
        throw new ValidationError("At least one ingredient must be provided");
      }

      for (const ingredient of ingredients) {
        if (
          !Number.isInteger(ingredient.ingredientId) ||
          ingredient.ingredientId <= 0
        ) {
          throw new ValidationError(
            `Invalid ingredient ID: ${ingredient.ingredientId}`
          );
        }

        if (typeof ingredient.qty !== "number" || ingredient.qty <= 0) {
          throw new ValidationError(
            `Ingredient quantity must be a positive number. Got: ${ingredient.qty}`
          );
        }

        if (ingredient.qty > 10000) {
          throw new BusinessLogicError( // BusinessLogicError is fine here for a "sanity check"
            `Ingredient quantity ${ingredient.qty} seems unreasonably high. Please verify.`
          );
        }
      }

      const ingredientIds = ingredients.map((ing) => ing.ingredientId);
      const existingIngredients =
        await this.menuRepository.validateIngredientIds(ingredientIds, tx);

      const notFoundIngredients = ingredientIds.filter(
        (id) => !existingIngredients.find((ing) => ing.id === id)
      );

      if (notFoundIngredients.length > 0) {
        throw new NotFoundError("Ingredients", notFoundIngredients.join(", "));
      }

      await this.menuRepository.addIngredients(itemId, ingredients, tx);
      const updatedItem = await this.menuRepository.findByIdWithIngredients(
        itemId,
        tx
      );
      return MenuMapper.toMenuItemDetailDTO(updatedItem!);
    });

    // Prepare new requirements untuk event
    const newRequirements = result.ingredients.map((ing) => ({
      ingredientId: ing.id,
      quantity: ing.qty,
    }));

    const affectedIngredientIds = ingredients.map((ing) => ing.ingredientId);

    // Emit event untuk legitimate cross-module coordination
    const ingredientEvent = new MenuIngredientsChangedEvent(
      itemId,
      result.name,
      "INGREDIENTS_ADDED",
      affectedIngredientIds,
      previousRequirements,
      newRequirements
    );

    this.eventBus
      .publish(MenuIngredientsChangedEvent.name, ingredientEvent)
      .catch((error) => {
        logger.error(
          "Failed to emit MenuIngredientsChangedEvent after adding ingredients",
          {
            menuItemId: itemId,
            menuItemName: result.name,
            addedIngredientsCount: ingredients.length,
            error: error instanceof Error ? error.message : String(error),
          }
        );
      });

    return result;
  }

  async updateMenuItemIngredients(
    itemId: number,
    ingredients: MenuItemIngredientDTO[]
  ): Promise<MenuItemDetailDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const menuItem = await this.menuRepository.findById(itemId, tx);
      if (!menuItem) throw new NotFoundError("Menu Item", itemId);

      await this.menuRepository.replaceIngredients(itemId, ingredients, tx);

      // Return updated menu item with ingredients
      const updatedItem = await this.menuRepository.findByIdWithIngredients(
        itemId,
        tx
      );
      return MenuMapper.toMenuItemDetailDTO(updatedItem!);
    });
  }

  async removeMenuItemIngredient(
    itemId: number,
    ingredientId: number
  ): Promise<void> {
    await this.databaseService.transaction(async (tx) => {
      const menuItem = await this.menuRepository.findById(itemId, tx);
      if (!menuItem) throw new NotFoundError("Menu Item", itemId);

      const ingredient = await this.menuRepository.findIngredientRelation(
        itemId,
        ingredientId,
        tx
      );
      if (!ingredient) {
        throw new NotFoundError(
          "Menu Item Ingredient relation",
          `${itemId}-${ingredientId}`
        );
      }

      await this.menuRepository.removeIngredient(itemId, ingredientId, tx);
    });
  }

  // ===============================================
  // INTEGRATION & HELPER METHODS
  // ===============================================

  // INTEGRATION INTERFACE: Pure menu + ingredient data without availability calculation
  async getMenuItemsWithIngredients(
    itemIds: number[]
  ): Promise<MenuItemDetailDTO[]> {
    const menuItems = await this.menuRepository.findByIdsWithIngredients(
      itemIds
    );

    const notFoundItems = itemIds.filter(
      (id) => !menuItems.find((item) => item.id === id)
    );
    if (notFoundItems.length > 0) {
      throw new NotFoundError("Menu Items", notFoundItems.join(", "));
    }

    return MenuMapper.toMenuItemDetailDTOs(menuItems);
  }

  // INTEGRATION INTERFACE: Return pure menu + ingredient requirements without stock calculation
  async getMenuItemsIngredientRequirements(itemIds: number[]): Promise<
    {
      itemId: number;
      name: string;
      ingredients: { ingredientId: number; qty: number }[];
    }[]
  > {
    const menuItems = await this.menuRepository.findByIdsWithIngredients(
      itemIds
    );

    return menuItems.map((item) => ({
      itemId: item.id,
      name: item.name,
      ingredients: item.ingredients.map((ing: any) => ({
        ingredientId: ing.ingredient.id,
        qty: ing.qty,
      })),
    }));
  }

  // Helper method for other services - no events
  async getMenuItemsByIds(itemIds: number[]): Promise<MenuItemResponseDTO[]> {
    const menuItems = await this.menuRepository.findByIdsWithIngredients(
      itemIds
    );
    return MenuMapper.toMenuItemResponseDTOs(menuItems);
  }

  // ===============================================
  // VALIDATION HELPERS
  // ===============================================

  private validateVideoUrl(url: string): void {
    if (!url.trim()) {
      throw new ValidationError("Video URL cannot be empty");
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      throw new ValidationError("Invalid video URL format");
    }

    // Log warning for monitoring (not blocking)
    const knownPlatforms = [
      "youtube.com",
      "youtu.be",
      "vimeo.com",
      "publitio.com",
    ];
    const isKnownPlatform = knownPlatforms.some((platform) =>
      url.includes(platform)
    );

    if (!isKnownPlatform) {
      logger.warn("Video URL from unknown platform", { url });
    }
  }

  private validateNutrition(nutrition: any): void {
    if (typeof nutrition !== "object" || nutrition === null) {
      throw new ValidationError("Nutrition must be a valid JSON object");
    }

    // Validate numeric fields if present
    const numericFields = ["calories"];
    for (const field of numericFields) {
      if (nutrition[field] !== undefined) {
        const value = Number(nutrition[field]);
        if (isNaN(value) || value < 0) {
          throw new ValidationError(
            `Nutrition ${field} must be a positive number`
          );
        }
      }
    }

    // Size validation (prevent huge JSON)
    const jsonString = JSON.stringify(nutrition);
    if (jsonString.length > 5000) {
      // 5KB limit
      throw new ValidationError("Nutrition data is too large (max 5KB)");
    }
  }
}
