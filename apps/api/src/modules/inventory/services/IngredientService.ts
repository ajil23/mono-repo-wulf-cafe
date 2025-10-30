import { inject, injectable } from "tsyringe";
import { IngredientRepository } from "../repositories/IngredientRepository";
import { StockTransactionRepository } from "../repositories/StockTransactionRepository";
import { InventoryMapper } from "../mappers/InventoryMapper";
import {
  CreateIngredientDTO,
  UpdateIngredientDTO,
  IngredientResponseDTO,
  IngredientStockStatusDTO,
  LowStockAlertDTO,
  IngredientSearchFiltersDTO,
} from "../dtos/InventoryDTOs";
import DatabaseService from "../../../config/db";
import {
  ConflictError,
  NotFoundError,
  BusinessLogicError,
  ValidationError,
} from "../../../common/errors";

@injectable()
export class IngredientService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(IngredientRepository)
    private ingredientRepository: IngredientRepository,
    @inject(StockTransactionRepository)
    private stockTransactionRepository: StockTransactionRepository
  ) {}

  async createIngredient(
    data: CreateIngredientDTO
  ): Promise<IngredientResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // Business rule validation using built-in JavaScript capabilities
      if (!data.name?.trim()) {
        throw new ValidationError(
          "Ingredient name is required and cannot be empty"
        );
      }

      if (!data.unit?.trim()) {
        throw new ValidationError(
          "Ingredient unit is required and cannot be empty"
        );
      }

      // Validate initial stock is not negative
      if (data.currentStock !== undefined && data.currentStock < 0) {
        throw new ValidationError("Initial stock cannot be negative");
      }

      // Validate low stock alert is not negative
      if (data.lowStockAlert !== undefined && data.lowStockAlert < 0) {
        throw new ValidationError(
          "Low stock alert threshold cannot be negative"
        );
      }

      // Validate unique name
      const existingIngredient = await this.ingredientRepository.findByName(
        data.name.trim(),
        tx
      );
      if (existingIngredient) {
        throw new ConflictError(
          `Ingredient with name '${data.name}' already exists`
        );
      }

      const cleanData: CreateIngredientDTO = {
        name: data.name.trim(),
        unit: data.unit.trim(),
        currentStock: data.currentStock || 0,
        lowStockAlert: data.lowStockAlert,
      };

      const ingredient = await this.ingredientRepository.create(cleanData, tx);

      // Create initial stock transaction if stock > 0
      if (cleanData.currentStock > 0) {
        await this.stockTransactionRepository.create(
          {
            ingredientId: ingredient.id,
            change: cleanData.currentStock,
            reason: "Initial stock entry",
          },
          tx
        );
      }

      return InventoryMapper.toIngredientResponseDTO(ingredient);
    });
  }

  async getAllIngredients(
    page: number = 1,
    limit: number = 20,
    filters?: IngredientSearchFiltersDTO
  ) {
    const result = await this.ingredientRepository.findAllWithPagination(
      page,
      limit,
      filters
    );
    const ingredients = InventoryMapper.toIngredientResponseDTOs(result.data);

    return {
      data: ingredients,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getIngredientById(
    ingredientId: number
  ): Promise<IngredientResponseDTO> {
    const ingredient = await this.ingredientRepository.findById(ingredientId);
    if (!ingredient) throw new NotFoundError("Ingredient", ingredientId);

    return InventoryMapper.toIngredientResponseDTO(ingredient);
  }

  async getIngredientWithUsage(ingredientId: number): Promise<any> {
    const ingredient = await this.ingredientRepository.findByIdWithUsage(
      ingredientId
    );
    if (!ingredient) throw new NotFoundError("Ingredient", ingredientId);

    return {
      ...InventoryMapper.toIngredientResponseDTO(ingredient),
      usageInMenuItems: ingredient.menuLinks?.length || 0,
      totalTransactions: ingredient._count?.stockLogs || 0,
      menuItems:
        ingredient.menuLinks?.map((link: any) => ({
          id: link.menuItem.id,
          name: link.menuItem.name,
          category: link.menuItem.category?.name,
          quantity: link.qty,
        })) || [],
    };
  }

  async updateIngredient(
    ingredientId: number,
    data: UpdateIngredientDTO
  ): Promise<IngredientResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingIngredient = await this.ingredientRepository.findById(
        ingredientId,
        tx
      );
      if (!existingIngredient)
        throw new NotFoundError("Ingredient", ingredientId);

      // Validate fields if provided
      if (data.name !== undefined && !data.name?.trim()) {
        throw new ValidationError("Ingredient name cannot be empty");
      }

      if (data.unit !== undefined && !data.unit?.trim()) {
        throw new ValidationError("Ingredient unit cannot be empty");
      }

      if (data.lowStockAlert !== undefined && data.lowStockAlert < 0) {
        throw new ValidationError(
          "Low stock alert threshold cannot be negative"
        );
      }

      // Validate unique name if changing
      if (data.name && data.name.trim() !== existingIngredient.name) {
        const nameExists = await this.ingredientRepository.findByName(
          data.name.trim(),
          tx
        );
        if (nameExists) {
          throw new ConflictError(
            `Ingredient with name '${data.name}' already exists`
          );
        }
      }

      // Clean data before update
      const cleanData: UpdateIngredientDTO = {};
      if (data.name) cleanData.name = data.name.trim();
      if (data.unit) cleanData.unit = data.unit.trim();
      if (data.lowStockAlert !== undefined)
        cleanData.lowStockAlert = data.lowStockAlert;

      const updatedIngredient = await this.ingredientRepository.update(
        ingredientId,
        cleanData,
        tx
      );
      return InventoryMapper.toIngredientResponseDTO(updatedIngredient);
    });
  }

  async deleteIngredient(ingredientId: number): Promise<void> {
    await this.databaseService.transaction(async (tx) => {
      const ingredient = await this.ingredientRepository.findById(
        ingredientId,
        tx
      );
      if (!ingredient) throw new NotFoundError("Ingredient", ingredientId);

      // Business logic: Check if ingredient is used in menu items
      const usageCount = await this.ingredientRepository.countUsageInMenuItems(
        ingredientId,
        tx
      );
      if (usageCount > 0) {
        throw new BusinessLogicError(
          `Cannot delete ingredient that is used in ${usageCount} menu items. Remove from menu items first.`
        );
      }

      await this.ingredientRepository.delete(ingredientId, tx);
    });
  }

  // ===============================================
  // STOCK STATUS AND MONITORING
  // ===============================================

  async getAllIngredientsWithStatus(): Promise<IngredientStockStatusDTO[]> {
    const ingredients = await this.ingredientRepository.findAll();
    return InventoryMapper.toIngredientStockStatusDTOs(ingredients);
  }

  async getLowStockAlerts(): Promise<LowStockAlertDTO[]> {
    const lowStockIngredients =
      await this.ingredientRepository.findLowStockIngredients();
    return InventoryMapper.toLowStockAlertDTOs(lowStockIngredients);
  }

  async getOutOfStockIngredients(): Promise<IngredientResponseDTO[]> {
    const outOfStockIngredients =
      await this.ingredientRepository.findOutOfStockIngredients();
    return InventoryMapper.toIngredientResponseDTOs(outOfStockIngredients);
  }

  async getIngredientsWithoutAlerts(): Promise<IngredientResponseDTO[]> {
    const ingredients =
      await this.ingredientRepository.findIngredientsWithoutAlert();
    return InventoryMapper.toIngredientResponseDTOs(ingredients);
  }

  async getUnusedIngredients(): Promise<IngredientResponseDTO[]> {
    const unusedIngredients =
      await this.ingredientRepository.findUnusedIngredients();
    return InventoryMapper.toIngredientResponseDTOs(unusedIngredients);
  }

  // ===============================================
  // BATCH OPERATIONS
  // ===============================================

  async batchCreateIngredients(ingredients: CreateIngredientDTO[]): Promise<{
    created: number;
    ingredients: IngredientResponseDTO[];
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // Business rule validation for batch
      if (!Array.isArray(ingredients) || ingredients.length === 0) {
        throw new ValidationError("At least one ingredient must be provided");
      }

      // Validate each ingredient using same logic as single create
      for (const ingredient of ingredients) {
        if (!ingredient.name?.trim()) {
          throw new ValidationError(
            `Ingredient name is required for all items`
          );
        }
        if (!ingredient.unit?.trim()) {
          throw new ValidationError(
            `Ingredient unit is required for all items`
          );
        }
        if (
          ingredient.currentStock !== undefined &&
          ingredient.currentStock < 0
        ) {
          throw new ValidationError(
            `Initial stock cannot be negative for ${ingredient.name}`
          );
        }
      }

      // Check for duplicates within the batch using built-in Array methods
      const names = ingredients.map((ing) => ing.name.trim().toLowerCase());
      const duplicates = names.filter(
        (name, index) => names.indexOf(name) !== index
      );
      if (duplicates.length > 0) {
        throw new ValidationError(
          `Duplicate ingredient names found in the provided batch: ${duplicates.join(
            ", "
          )}`
        );
      }

      // Check for existing ingredients in database
      const existingNames = await Promise.all(
        ingredients.map((ing) =>
          this.ingredientRepository.findByName(ing.name.trim(), tx)
        )
      );
      const conflicts = existingNames
        .filter(Boolean)
        .map((ing: any) => ing.name);
      if (conflicts.length > 0) {
        throw new ConflictError(
          `Ingredients already exist: ${conflicts.join(", ")}`
        );
      }

      // Clean data using built-in methods
      const cleanIngredients = ingredients.map((ing) => ({
        name: ing.name.trim(),
        unit: ing.unit.trim(),
        currentStock: ing.currentStock || 0,
        lowStockAlert: ing.lowStockAlert,
      }));

      // Create ingredients
      const createdCount = await this.ingredientRepository.batchCreate(
        cleanIngredients,
        tx
      );

      // Get created ingredients for response
      const createdIngredients = await Promise.all(
        cleanIngredients.map((ing) =>
          this.ingredientRepository.findByName(ing.name, tx)
        )
      );

      const responseIngredients = InventoryMapper.toIngredientResponseDTOs(
        createdIngredients.filter(Boolean)
      );

      return {
        created: createdCount,
        ingredients: responseIngredients,
      };
    });
  }

  // ===============================================
  // AVAILABILITY CHECKING FOR MENU INTEGRATION
  // ===============================================

  async checkIngredientsAvailability(
    ingredientRequirements: { ingredientId: number; requiredQuantity: number }[]
  ): Promise<any[]> {
    if (
      !Array.isArray(ingredientRequirements) ||
      ingredientRequirements.length === 0
    ) {
      throw new ValidationError("Ingredient requirements must be provided");
    }

    const ingredientIds = ingredientRequirements.map((req) => req.ingredientId);
    const ingredients = await this.ingredientRepository.findByIds(
      ingredientIds
    );

    // Check if all ingredients exist
    const notFoundIds = ingredientIds.filter(
      (id) => !ingredients.find((ing) => ing.id === id)
    );
    if (notFoundIds.length > 0) {
      throw new NotFoundError("Ingredients", notFoundIds.join(", "));
    }

    return ingredientRequirements.map((requirement) => {
      const ingredient = ingredients.find(
        (ing) => ing.id === requirement.ingredientId
      )!;
      return InventoryMapper.toIngredientAvailabilityDTO(
        ingredient,
        requirement.requiredQuantity
      );
    });
  }

  // Helper method for other services - no events
  async getIngredientsByIds(
    ingredientIds: number[]
  ): Promise<IngredientResponseDTO[]> {
    const ingredients = await this.ingredientRepository.findByIds(
      ingredientIds
    );
    return InventoryMapper.toIngredientResponseDTOs(ingredients);
  }
}
