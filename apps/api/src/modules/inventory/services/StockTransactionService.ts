import { inject, injectable } from "tsyringe";
import DatabaseService from "../../../config/db";
import {
  CreateStockTransactionDTO,
  StockTransactionResponseDTO,
  StockAdjustmentDTO,
  BulkStockAdjustmentDTO,
  BulkStockDeductionDTO,
  StockMovementReportDTO,
  StockTransactionFiltersDTO,
} from "../dtos/InventoryDTOs";
import { IngredientRepository } from "../repositories/IngredientRepository";
import { StockTransactionRepository } from "../repositories/StockTransactionRepository";
import {
  BusinessLogicError,
  NotFoundError,
  ValidationError,
} from "../../../common/errors";
import { InventoryMapper } from "../mappers/InventoryMapper";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  LowStockDetectedEvent,
  StockTransactionCreatedEvent,
} from "../events/InventoryEvents";
import logger from "../../../common/utils/logger";

@injectable()
export class StockTransactionService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(StockTransactionRepository)
    private stockTransactionRepository: StockTransactionRepository,
    @inject(IngredientRepository)
    private ingredientRepository: IngredientRepository,
    @inject(EventBus)
    private eventBus: EventBus
  ) {}

  async createStockTransaction(
    data: CreateStockTransactionDTO
  ): Promise<StockTransactionResponseDTO> {
    let ingredientInfo: any = null;
    let newStock = 0;

    const result = await this.databaseService.transaction(async (tx) => {
      // Business rule validation using built-in JavaScript capabilities
      if (!Number.isInteger(data.ingredientId) || data.ingredientId <= 0) {
        throw new ValidationError("Valid ingredient ID is required");
      }

      if (typeof data.change !== "number" || data.change === 0) {
        throw new ValidationError("Stock change must be a non-zero number");
      }

      // Validate reasonable change limits using simple comparison
      if (Math.abs(data.change) > 100000) {
        throw new BusinessLogicError(
          `Stock change ${data.change} seems unreasonably large. Please verify.`
        );
      }

      // Validate ingredient exists
      const ingredient = await this.ingredientRepository.findById(
        data.ingredientId,
        tx
      );

      if (!ingredient) {
        throw new NotFoundError("Ingredient", data.ingredientId);
      }

      ingredientInfo = ingredient;

      // Business logic: Check for negative stock after deduction
      if (data.change < 0) {
        newStock = ingredient.currentStock + data.change; // change is negative
        if (newStock < 0) {
          throw new BusinessLogicError(
            `Insufficient stock. Available: ${
              ingredient.currentStock
            }, Required: ${Math.abs(data.change)}`
          );
        }
      } else {
        newStock = ingredient.currentStock + data.change;
      }

      // Create transaction record
      const transaction = await this.stockTransactionRepository.create(
        data,
        tx
      );

      // Update ingredient stock using built-in arithmetic
      await this.ingredientRepository.updateStock(ingredient.id, newStock, tx);

      return InventoryMapper.toStockTransactionResponseDTO(transaction);
    });

    const stockTxEvent = new StockTransactionCreatedEvent(
      result.id,
      data.ingredientId,
      ingredientInfo.name,
      data.change,
      newStock,
      data.reason || null,
      data.refOrderItemIds?.length ? data.refOrderItemIds : null,
      data.createdByStaffId || null
    );

    try {
      await this.eventBus.publish(
        StockTransactionCreatedEvent.name,
        stockTxEvent
      );
    } catch (error) {
      logger.error("Failed to emit StockTransactionCreatedEvent", {
        ...data,
        newStock,
        ingredientName: ingredientInfo.name,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    if (ingredientInfo.lowStockAlert) {
      if (newStock <= ingredientInfo.lowStockAlert && newStock > 0) {
        const severity =
          newStock <= ingredientInfo.lowStockAlert * 0.3
            ? "CRITICAL"
            : "WARNING";

        const lowStockEvent = new LowStockDetectedEvent(
          ingredientInfo.id,
          ingredientInfo.name,
          newStock,
          ingredientInfo.lowStockAlert,
          ingredientInfo.unit,
          severity
        );

        try {
          await this.eventBus.publish(
            LowStockDetectedEvent.name,
            lowStockEvent
          );

          logger.warn("Low stock detected after transaction", {
            ingredientId: ingredientInfo.id,
            ingredientName: ingredientInfo.name,
            currentStock: newStock,
            threshold: ingredientInfo.lowStockAlert,
            severity,
          });
        } catch (error) {
          logger.error("Failed to emit LowStockDetectedEvent", {
            ingredientId: ingredientInfo.id,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return result;
  }

  // ... (getAllTransactions, getTransactionsByIngredient, getTransactionById)
  async getAllTransactions(
    page: number = 1,
    limit: number = 20,
    filters?: StockTransactionFiltersDTO
  ) {
    const result = await this.stockTransactionRepository.findWithPagination(
      page,
      limit,
      filters
    );
    const transactions = InventoryMapper.toStockTransactionResponseDTOs(
      result.data
    );

    return {
      data: transactions,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getTransactionsByIngredient(
    ingredientId: number,
    limit?: number
  ): Promise<StockTransactionResponseDTO[]> {
    const transactions =
      await this.stockTransactionRepository.findByIngredientId(
        ingredientId,
        limit
      );
    return InventoryMapper.toStockTransactionResponseDTOs(transactions);
  }

  async getTransactionById(
    transactionId: number
  ): Promise<StockTransactionResponseDTO> {
    const transaction = await this.stockTransactionRepository.findById(
      transactionId
    );
    if (!transaction)
      throw new NotFoundError("Stock Transaction", transactionId);

    return InventoryMapper.toStockTransactionResponseDTO(transaction);
  }

  // ===============================================
  // STOCK ADJUSTMENT OPERATIONS
  // ===============================================

  async adjustStock(
    data: StockAdjustmentDTO
  ): Promise<StockTransactionResponseDTO> {
    return this.databaseService.transaction((tx) =>
      this._adjustStock(data, tx)
    );
  }

  async bulkAdjustStock(data: BulkStockAdjustmentDTO): Promise<{
    processed: number;
    transactions: StockTransactionResponseDTO[];
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // Business rule validation for bulk operation
      if (!Array.isArray(data.adjustments) || data.adjustments.length === 0) {
        throw new ValidationError("At least one adjustment must be provided");
      }

      if (data.adjustments.length > 100) {
        throw new ValidationError("Maximum 100 adjustments allowed per batch");
      }

      // Validate each adjustment using built-in validation
      for (const adjustment of data.adjustments) {
        if (
          !Number.isInteger(adjustment.ingredientId) ||
          adjustment.ingredientId <= 0
        ) {
          throw new ValidationError(
            `Invalid ingredient ID: ${adjustment.ingredientId}`
          );
        }
        if (
          typeof adjustment.newStock !== "number" ||
          adjustment.newStock < 0
        ) {
          throw new ValidationError(
            `Invalid stock level for ingredient ${adjustment.ingredientId}`
          );
        }
        if (!adjustment.reason?.trim()) {
          throw new ValidationError(
            `Reason required for ingredient ${adjustment.ingredientId}`
          );
        }
      }

      // Process adjustments sequentially to maintain data consistency
      const transactions: StockTransactionResponseDTO[] = [];

      for (const adjustment of data.adjustments) {
        const result = await this._adjustStock(adjustment, tx);
        transactions.push(result);
      }

      return {
        processed: transactions.length,
        transactions,
      };
    });
  }

  // ===============================================
  // STOCK DEDUCTION OPERATIONS (FOR ORDER PROCESSING)
  // ===============================================

  // CORE FEATURE: Bulk stock deduction for order processing
  // This method will be called by order module when order is created
  async bulkDeductStock(data: BulkStockDeductionDTO): Promise<{
    processed: number;
    transactions: StockTransactionResponseDTO[];
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // Business rule validation for bulk deduction
      if (!Array.isArray(data.deductions) || data.deductions.length === 0) {
        throw new ValidationError("At least one deduction must be provided");
      }

      // Validate each deduction using built-in methods
      for (const deduction of data.deductions) {
        if (
          !Number.isInteger(deduction.ingredientId) ||
          deduction.ingredientId <= 0
        ) {
          throw new ValidationError(
            `Invalid ingredient ID: ${deduction.ingredientId}`
          );
        }
        if (typeof deduction.quantity !== "number" || deduction.quantity <= 0) {
          throw new ValidationError(
            `Invalid quantity for ingredient ${deduction.ingredientId}`
          );
        }
      }

      // Pre-validate all ingredients have sufficient stock
      const ingredientIds = data.deductions.map((d) => d.ingredientId);
      const ingredients = await this.ingredientRepository.findByIds(
        ingredientIds,
        tx
      );

      for (const deduction of data.deductions) {
        const ingredient = ingredients.find(
          (ing) => ing.id === deduction.ingredientId
        );
        if (!ingredient) {
          throw new NotFoundError("Ingredient", deduction.ingredientId);
        }

        if (ingredient.currentStock < deduction.quantity) {
          throw new BusinessLogicError(
            `Insufficient stock for ingredient ${ingredient.name}. Available: ${ingredient.currentStock}, Required: ${deduction.quantity}`
          );
        }
      }

      // Process all deductions using createStockTransaction
      const transactions: StockTransactionResponseDTO[] = [];

      for (const deduction of data.deductions) {
        const transactionData: CreateStockTransactionDTO = {
          ingredientId: deduction.ingredientId,
          change: -deduction.quantity, // Negative for deduction
          reason: "Stock deduction for order",
          refOrderItemIds: deduction.refOrderItemIds || [],
        };

        // Panggil helper method privat, bukan metode publik yang membuat transaksi baru
        const transaction = await this._createStockTransaction(
          transactionData,
          tx
        );
        transactions.push(transaction);
      }

      return {
        processed: transactions.length,
        transactions,
      };
    });
  }

  // ===============================================
  // REPORTING AND ANALYTICS
  // ===============================================

  async getStockMovementReport(
    ingredientId: number,
    dateFrom: Date,
    dateTo: Date
  ): Promise<StockMovementReportDTO> {
    // Validate date range using built-in Date comparison
    if (dateFrom > dateTo) {
      throw new ValidationError("Start date cannot be later than end date");
    }

    const ingredient = await this.ingredientRepository.findById(ingredientId);
    if (!ingredient) throw new NotFoundError("Ingredient", ingredientId);

    const transactions = await this.stockTransactionRepository.findByDateRange(
      dateFrom,
      dateTo,
      ingredientId
    );

    const summary =
      await this.stockTransactionRepository.getStockMovementSummary(
        ingredientId,
        dateFrom,
        dateTo
      );

    // Calculate opening stock using built-in arithmetic
    const openingStock = ingredient.currentStock - summary.netChange;

    return InventoryMapper.toStockMovementReportDTO(
      ingredient,
      transactions,
      openingStock
    );
  }

  async getConsumptionReport(
    dateFrom: Date,
    dateTo: Date
  ): Promise<StockTransactionResponseDTO[]> {
    // Validate date range
    if (dateFrom > dateTo) {
      throw new ValidationError("Start date cannot be later than end date");
    }

    const consumptionTransactions =
      await this.stockTransactionRepository.getConsumptionByOrderItems(
        dateFrom,
        dateTo
      );

    return InventoryMapper.toStockTransactionResponseDTOs(
      consumptionTransactions
    );
  }

  async getMostConsumedIngredients(
    dateFrom: Date,
    dateTo: Date,
    limit: number = 10
  ): Promise<any[]> {
    // Validate inputs using built-in validation
    if (dateFrom > dateTo) {
      throw new ValidationError("Start date cannot be later than end date");
    }

    if (limit <= 0 || limit > 100) {
      throw new ValidationError("Limit must be between 1 and 100");
    }

    return await this.stockTransactionRepository.getMostConsumedIngredients(
      dateFrom,
      dateTo,
      limit
    );
  }

  async getWastageReport(
    dateFrom: Date,
    dateTo: Date
  ): Promise<StockTransactionResponseDTO[]> {
    // Validate date range
    if (dateFrom > dateTo) {
      throw new ValidationError("Start date cannot be later than end date");
    }

    const wastageTransactions =
      await this.stockTransactionRepository.getWastageReport(dateFrom, dateTo);
    return InventoryMapper.toStockTransactionResponseDTOs(wastageTransactions);
  }

  // Helper method for other services - no events
  async getTransactionsByDateRange(
    dateFrom: Date,
    dateTo: Date,
    ingredientId?: number
  ): Promise<StockTransactionResponseDTO[]> {
    const transactions = await this.stockTransactionRepository.findByDateRange(
      dateFrom,
      dateTo,
      ingredientId
    );
    return InventoryMapper.toStockTransactionResponseDTOs(transactions);
  }

  // ===============================================
  // PRIVATE HELPER METHODS (NON-TRANSACTIONAL LOGIC)
  // ===============================================

  private async _createStockTransaction(
    data: CreateStockTransactionDTO,
    tx: any
  ): Promise<StockTransactionResponseDTO> {
    // Business rule validation using built-in JavaScript capabilities
    if (!Number.isInteger(data.ingredientId) || data.ingredientId <= 0) {
      throw new ValidationError("Valid ingredient ID is required");
    }

    if (typeof data.change !== "number" || data.change === 0) {
      throw new ValidationError("Stock change must be a non-zero number");
    }

    // Validate reasonable change limits using simple comparison
    if (Math.abs(data.change) > 100000) {
      throw new ValidationError(
        `Stock change ${data.change} seems unreasonably large. Please verify.`
      );
    }

    // Validate ingredient exists
    const ingredient = await this.ingredientRepository.findById(
      data.ingredientId,
      tx
    );

    if (!ingredient) {
      throw new NotFoundError("Ingredient", data.ingredientId);
    }

    // Business logic: Check for negative stock after deduction
    let newStock: number;
    if (data.change < 0) {
      newStock = ingredient.currentStock + data.change; // change is negative
      if (newStock < 0) {
        throw new BusinessLogicError(
          `Insufficient stock. Available: ${
            ingredient.currentStock
          }, Required: ${Math.abs(data.change)}`
        );
      }
    } else {
      newStock = ingredient.currentStock + data.change;
    }

    // Create transaction record
    const transaction = await this.stockTransactionRepository.create(data, tx);

    // Update ingredient stock using built-in arithmetic
    await this.ingredientRepository.updateStock(ingredient.id, newStock, tx);

    return InventoryMapper.toStockTransactionResponseDTO(transaction);
  }

  private async _adjustStock(
    data: StockAdjustmentDTO,
    tx: any
  ): Promise<StockTransactionResponseDTO> {
    // Business rule validation
    if (!Number.isInteger(data.ingredientId) || data.ingredientId <= 0) {
      throw new ValidationError("Valid ingredient ID is required");
    }

    if (typeof data.newStock !== "number" || data.newStock < 0) {
      throw new ValidationError(
        "New stock level must be a non-negative number"
      );
    }

    if (!data.reason?.trim()) {
      throw new ValidationError("Reason for stock adjustment is required");
    }

    // Validate reasonable stock levels
    if (data.newStock > 100000) {
      throw new ValidationError(
        `Stock level ${data.newStock} seems unreasonably high. Please verify.`
      );
    }

    // Validate ingredient exists
    const ingredient = await this.ingredientRepository.findById(
      data.ingredientId,
      tx
    );
    if (!ingredient) throw new NotFoundError("Ingredient", data.ingredientId);

    // Calculate stock change using built-in arithmetic
    const stockChange = data.newStock - ingredient.currentStock;

    if (stockChange === 0) {
      throw new BusinessLogicError(
        "New stock level is the same as current stock level"
      );
    }

    // Create adjustment transaction by calling the other private helper
    return this._createStockTransaction(
      {
        ingredientId: data.ingredientId,
        change: stockChange,
        reason: `Stock adjustment: ${data.reason.trim()}`,
        createdByStaffId: data.createdByStaffId,
      },
      tx
    );
  }
}
