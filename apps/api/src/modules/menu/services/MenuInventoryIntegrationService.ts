import { inject, injectable } from "tsyringe";
import { CustomerMenuService } from "./CustomerMenuService";
import { IngredientService } from "../../inventory/services/IngredientService";
import { MenuItemDetailDTO } from "../dtos/MenuDTOs";
import { NotFoundError } from "../../../common/errors";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

@injectable()
export class MenuInventoryIntegrationService {
  constructor(
    @inject(CustomerMenuService) private menuService: CustomerMenuService,
    @inject(IngredientService) private ingredientService: IngredientService,
    @inject(RedisService) private redisService: RedisService
  ) {}

  // ===============================================
  // REAL-TIME AVAILABILITY & VALIDATION
  // ===============================================

  // INTEGRATION FEATURE: Complete order validation with availability checking
  // Flow: Pre-order validation -> validate items + check stock -> proceed to order
  async validateItemsForOrder(itemIds: number[]): Promise<{
    availableItems: (MenuItemDetailDTO & { isAvailable: boolean })[];
    unavailableItems: (MenuItemDetailDTO & {
      isAvailable: boolean;
      unavailableIngredients: string[];
    })[];
    allAvailable: boolean;
  }> {
    // Step 1: Validate menu items exist
    const menuValidation = await this.menuService.validateMenuItemsExist(
      itemIds
    );

    if (menuValidation.notFoundItems.length > 0) {
      throw new NotFoundError(
        "Menu Items",
        menuValidation.notFoundItems.join(", ")
      );
    }

    // Step 2: Batch check cache menggunakan Redis pipeline untuk efficiency
    const cacheKeys = menuValidation.existingItems.map(
      (item) => `menu:availability:${item.id}`
    );
    let cachedResults: Array<any> = [];

    try {
      // Redis pipeline operation untuk batch get
      const pipelineOps = cacheKeys.map((key) => ({
        command: "get",
        args: [key],
      }));
      const pipelineResults = await this.redisService.pipeline(pipelineOps);

      cachedResults = pipelineResults.map(([error, result]) => {
        if (error || !result) return null;
        try {
          return JSON.parse(result);
        } catch {
          return null;
        }
      });
    } catch (pipelineError) {
      logger.warn("Redis pipeline failed for batch availability check", {
        itemCount: itemIds.length,
      });
      cachedResults = new Array(itemIds.length).fill(null);
    }

    // Step 3: Process items - use cache hits, calculate cache misses
    const availabilityPromises = menuValidation.existingItems.map(
      async (item, index) => {
        const cachedResult = cachedResults[index];

        if (cachedResult) {
          return cachedResult;
        }

        // Cache miss - calculate availability
        try {
          return await this.checkSingleItemAvailability(item.id);
        } catch (error) {
          logger.error("Error checking item availability in batch", {
            menuItemId: item.id,
            error: error instanceof Error ? error.message : String(error),
          });

          // Fallback: assume unavailable on error
          return {
            item,
            isAvailable: false,
            unavailableIngredients: ["Error checking availability"],
          };
        }
      }
    );

    const availabilityResults = await Promise.all(availabilityPromises);

    const availableItems = availabilityResults.filter(
      (result) => result.isAvailable
    );
    const unavailableItems = availabilityResults.filter(
      (result) => !result.isAvailable
    );

    return {
      availableItems,
      unavailableItems,
      allAvailable: unavailableItems.length === 0,
    };
  }

  // INTEGRATION FEATURE: Check single item availability with detailed information
  // Flow: Real-time availability check -> return item status with stock details
  async checkSingleItemAvailability(itemId: number): Promise<{
    item: MenuItemDetailDTO;
    isAvailable: boolean;
    unavailableIngredients: string[];
  }> {
    const cacheKey = `menu:availability:${itemId}`;

    try {
      const cachedResult = await this.redisService.get<{
        item: MenuItemDetailDTO;
        isAvailable: boolean;
        unavailableIngredients: string[];
      }>(cacheKey);

      if (cachedResult) {
        logger.debug("Menu availability cache hit", {
          menuItemId: itemId,
          isAvailable: cachedResult.isAvailable,
        });

        return cachedResult;
      }
    } catch (cacheError) {
      logger.warn(
        "Redis cache read failed, falling back to direct calculation",
        {
          menuItemId: itemId,
        }
      );
    }

    // Get menu item details
    const itemDetails = await this.menuService.checkSingleItemDetails(itemId);

    if (!itemDetails.hasIngredients) {
      // Items without ingredients are always available
      const result = {
        item: itemDetails.item,
        isAvailable: true,
        unavailableIngredients: [],
      };

      await this.redisService.set(cacheKey, result, 3600);
      return result;
    }

    // Get ingredient requirements
    const ingredientRequirements =
      await this.menuService.getMenuItemIngredientRequirements([itemId]);
    const itemRequirement = ingredientRequirements[0];

    if (
      !itemRequirement ||
      itemRequirement.ingredientRequirements.length === 0
    ) {
      const result = {
        item: itemDetails.item,
        isAvailable: true,
        unavailableIngredients: [],
      };

      await this.redisService.set(cacheKey, result, 3600);
      return result;
    }

    // Check ingredient availability
    const requirements = itemRequirement.ingredientRequirements.map((req) => ({
      ingredientId: req.ingredientId,
      requiredQuantity: req.requiredQuantity,
    }));

    const availabilities =
      await this.ingredientService.checkIngredientsAvailability(requirements);
    const unavailableIngredients = availabilities
      .filter((av: any) => !av.isAvailable)
      .map((av: any) => av.ingredientName);

    const result = {
      item: itemDetails.item,
      isAvailable: unavailableIngredients.length === 0,
      unavailableIngredients,
    };

    await this.redisService.set(cacheKey, result, 300);

    logger.debug("Menu availability calculated and cached", {
      menuItemId: itemId,
      isAvailable: result.isAvailable,
      unavailableIngredientsCount: unavailableIngredients.length,
      hasIngredients: itemDetails.hasIngredients,
    });

    return result;
  }

  // ===============================================
  // MENU & INVENTORY REPORTING
  // ===============================================

  // INTEGRATION FEATURE: Get menu items affected by low stock ingredients
  // Flow: Inventory alerts -> find affected menu items -> notify kitchen/management
  async getMenuItemsAffectedByLowStock(): Promise<
    {
      itemId: number;
      name: string;
      categoryName: string | null;
      affectedIngredients: {
        name: string;
        currentStock: number;
        alertThreshold: number;
      }[];
    }[]
  > {
    // Get low stock ingredients from inventory
    const lowStockAlerts = await this.ingredientService.getLowStockAlerts();

    if (lowStockAlerts.length === 0) {
      return [];
    }

    const lowStockIngredientIds = lowStockAlerts.map(
      (alert) => alert.ingredient.id
    );

    // Get menu items that use these ingredients
    const affectedMenuItems =
      await this.menuService.getMenuItemsAffectedByIngredients(
        lowStockIngredientIds
      );

    // Enhance with stock details
    return affectedMenuItems.map((item) => ({
      itemId: item.itemId,
      name: item.name,
      categoryName: item.categoryName,
      affectedIngredients: item.affectedIngredients.map((ing) => {
        const stockAlert = lowStockAlerts.find(
          (alert) => alert.ingredient.id === ing.id
        );
        return {
          name: ing.name,
          currentStock: stockAlert?.currentStock || 0,
          alertThreshold: stockAlert?.alertThreshold || 0,
        };
      }),
    }));
  }

  // INTEGRATION FEATURE: Get comprehensive menu availability status
  // Flow: Dashboard/reporting -> get complete menu status with stock information
  async getMenuAvailabilityOverview(): Promise<{
    totalItems: number;
    availableItems: number;
    unavailableItems: number;
    itemsAffectedByLowStock: number;
    criticalItems: {
      id: number;
      name: string;
      category: string;
      unavailableIngredients: string[];
    }[];
  }> {
    // Get all menu items with ingredients
    const categories = await this.menuService.getCustomerMenu();
    const allItemIds = categories.flatMap((cat) =>
      cat.items.map((item) => item.id)
    );

    if (allItemIds.length === 0) {
      return {
        totalItems: 0,
        availableItems: 0,
        unavailableItems: 0,
        itemsAffectedByLowStock: 0,
        criticalItems: [],
      };
    }

    // Check availability for all items
    const availabilityCheck = await this.validateItemsForOrder(allItemIds);

    // Get items affected by low stock
    const lowStockAffectedItems = await this.getMenuItemsAffectedByLowStock();

    // Identify critical items (completely unavailable)
    const criticalItems = availabilityCheck.unavailableItems.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category?.name || "No Category",
      unavailableIngredients: item.unavailableIngredients,
    }));

    return {
      totalItems: allItemIds.length,
      availableItems: availabilityCheck.availableItems.length,
      unavailableItems: availabilityCheck.unavailableItems.length,
      itemsAffectedByLowStock: lowStockAffectedItems.length,
      criticalItems,
    };
  }
}
