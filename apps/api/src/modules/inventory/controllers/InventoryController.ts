import { inject, injectable } from "tsyringe";
import { IngredientService } from "../services/IngredientService";
import { StockTransactionService } from "../services/StockTransactionService";
import { NextFunction, Request, Response } from "express";
import {
  CreateIngredientDTO,
  UpdateIngredientDTO,
  CreateStockTransactionDTO,
  StockAdjustmentDTO,
  BulkStockAdjustmentDTO,
  BulkStockDeductionDTO,
} from "../dtos/InventoryDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class InventoryController {
  constructor(
    @inject(IngredientService) private ingredientService: IngredientService,
    @inject(StockTransactionService)
    private stockTransactionService: StockTransactionService
  ) {}

  // ===============================================
  // INGREDIENT MANAGEMENT ENDPOINTS
  // ===============================================

  /**
   * POST /api/inventory/ingredients - Create new ingredient
   */
  async createIngredient(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateIngredientDTO = req.body;

      const result = await this.ingredientService.createIngredient(data);
      logger.info(`Ingredient created successfully`, {
        ingredientId: result.id,
        name: result.name,
      });

      return res.status(201).json({
        message: "Ingredient created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/ingredients - Get all ingredients with filtering
   */
  async getAllIngredients(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

      const rawStockStatus = req.query.stockStatus as string | undefined;
      const validStockStatuses = [
        "AVAILABLE",
        "LOW_STOCK",
        "OUT_OF_STOCK",
      ] as const;

      const hasLowStockAlert = req.query.hasLowStockAlert;
      const filters = {
        name: req.query.name as string,
        unit: req.query.unit as string,
        stockStatus: validStockStatuses.includes(rawStockStatus as any)
          ? (rawStockStatus as (typeof validStockStatuses)[number])
          : undefined,
        hasLowStockAlert:
          hasLowStockAlert === "true"
            ? true
            : hasLowStockAlert === "false"
            ? false
            : undefined,
        minStock: req.query.minStock
          ? parseInt(req.query.minStock as string)
          : undefined,
        maxStock: req.query.maxStock
          ? parseInt(req.query.maxStock as string)
          : undefined,
      };
      const result = await this.ingredientService.getAllIngredients(
        page,
        limit,
        filters
      );
      logger.info(`All ingredients retrieved successfully`, {
        count: result.data.length,
        filters: Object.keys(filters).filter(
          (key) => filters[key as keyof typeof filters] !== undefined
        ),
      });

      return res.status(200).json({
        message: "Ingredients retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/ingredients/:id - Get ingredient by ID
   */
  async getIngredientById(req: Request, res: Response, next: NextFunction) {
    try {
      const ingredientId = parseInt(req.params.id);

      const result = await this.ingredientService.getIngredientById(
        ingredientId
      );
      logger.info(`Ingredient retrieved`, { ingredientId });

      return res.status(200).json({
        message: "Ingredient retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/ingredients/:id/usage - Get ingredient with usage details
   */
  async getIngredientWithUsage(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const ingredientId = parseInt(req.params.id);

      const result = await this.ingredientService.getIngredientWithUsage(
        ingredientId
      );
      logger.info(`Ingredient usage details retrieved`, { ingredientId });

      return res.status(200).json({
        message: "Ingredient usage details retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/inventory/ingredients/:id - Update ingredient
   */
  async updateIngredient(req: Request, res: Response, next: NextFunction) {
    try {
      const ingredientId = parseInt(req.params.id);
      const data: UpdateIngredientDTO = req.body;

      const result = await this.ingredientService.updateIngredient(
        ingredientId,
        data
      );
      logger.info(`Ingredient updated`, {
        ingredientId,
        updates: Object.keys(data),
      });

      return res.status(200).json({
        message: "Ingredient updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/inventory/ingredients/:id - Delete ingredient
   */
  async deleteIngredient(req: Request, res: Response, next: NextFunction) {
    try {
      const ingredientId = parseInt(req.params.id);

      await this.ingredientService.deleteIngredient(ingredientId);
      logger.info(`Ingredient deleted`, { ingredientId });

      return res.status(200).json({
        message: "Ingredient deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/inventory/ingredients/batch - Create multiple ingredients
   */
  async batchCreateIngredients(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { ingredients }: { ingredients: CreateIngredientDTO[] } = req.body;

      const result = await this.ingredientService.batchCreateIngredients(
        ingredients
      );
      logger.info(`Batch ingredients created`, {
        requested: ingredients.length,
        created: result.created,
      });

      return res.status(201).json({
        message: `${result.created} ingredients created successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // STOCK STATUS AND MONITORING ENDPOINTS
  // ===============================================

  /**
   * GET /api/inventory/ingredients/status - Get all ingredients with stock status
   */
  async getAllIngredientsWithStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const result = await this.ingredientService.getAllIngredientsWithStatus();
      logger.info(`Ingredients with status retrieved`, {
        count: result.length,
      });

      return res.status(200).json({
        message: "Ingredients status retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/alerts/low-stock - Get low stock alerts
   */
  async getLowStockAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.ingredientService.getLowStockAlerts();
      logger.info(`Low stock alerts retrieved`, { count: result.length });

      return res.status(200).json({
        message: "Low stock alerts retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/ingredients/out-of-stock - Get out of stock ingredients
   */
  async getOutOfStockIngredients(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const result = await this.ingredientService.getOutOfStockIngredients();
      logger.info(`Out of stock ingredients retrieved`, {
        count: result.length,
      });

      return res.status(200).json({
        message: "Out of stock ingredients retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/ingredients/unused - Get unused ingredients
   */
  async getUnusedIngredients(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.ingredientService.getUnusedIngredients();
      logger.info(`Unused ingredients retrieved`, { count: result.length });

      return res.status(200).json({
        message: "Unused ingredients retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // STOCK TRANSACTION ENDPOINTS
  // ===============================================

  /**
   * POST /api/inventory/transactions - Create stock transaction
   */
  async createStockTransaction(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: CreateStockTransactionDTO = req.body;

      const result = await this.stockTransactionService.createStockTransaction(
        data
      );
      logger.info(`Stock transaction created`, {
        transactionId: result.id,
        ingredientId: data.ingredientId,
        change: data.change,
      });

      return res.status(201).json({
        message: "Stock transaction created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/transactions - Get all transactions with filtering
   */
  async getAllTransactions(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

      const rawChangeType = req.query.changeType as string | undefined;
      const validChangeTypes = ["IN", "OUT", "ALL"] as const;

      const changeType: "IN" | "OUT" | "ALL" | undefined =
        rawChangeType && validChangeTypes.includes(rawChangeType as any)
          ? (rawChangeType as "IN" | "OUT" | "ALL")
          : undefined;

      const filters = {
        ingredientId: req.query.ingredientId
          ? parseInt(req.query.ingredientId as string, 10)
          : undefined,
        dateFrom: req.query.dateFrom
          ? new Date(req.query.dateFrom as string)
          : undefined,
        dateTo: req.query.dateTo
          ? new Date(req.query.dateTo as string)
          : undefined,
        reasonContains: req.query.reasonContains as string,
        changeType,
        staffId: req.query.staffId
          ? parseInt(req.query.staffId as string, 10)
          : undefined,
      };

      const result = await this.stockTransactionService.getAllTransactions(
        page,
        limit,
        filters
      );
      logger.info(`Stock transactions retrieved`, {
        count: result.data.length,
        filters: Object.keys(filters).filter(
          (key) => filters[key as keyof typeof filters] !== undefined
        ),
      });

      return res.status(200).json({
        message: "Stock transactions retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/transactions/:id - Get transaction by ID
   */
  async getTransactionById(req: Request, res: Response, next: NextFunction) {
    try {
      const transactionId = parseInt(req.params.id);

      const result = await this.stockTransactionService.getTransactionById(
        transactionId
      );
      logger.info(`Stock transaction retrieved`, { transactionId });

      return res.status(200).json({
        message: "Stock transaction retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/transactions/ingredient/:ingredientId - Get transactions by ingredient
   */
  async getTransactionsByIngredient(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const ingredientId = parseInt(req.params.ingredientId);
      const limit = req.query.limit
        ? parseInt(req.query.limit as string)
        : undefined;

      const result =
        await this.stockTransactionService.getTransactionsByIngredient(
          ingredientId,
          limit
        );
      logger.info(`Ingredient transactions retrieved`, {
        ingredientId,
        count: result.length,
      });

      return res.status(200).json({
        message: "Ingredient transactions retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // STOCK ADJUSTMENT ENDPOINTS
  // ===============================================

  /**
   * POST /api/inventory/stock/adjust - Adjust stock level
   */
  async adjustStock(req: Request, res: Response, next: NextFunction) {
    try {
      const data: StockAdjustmentDTO = req.body;

      const result = await this.stockTransactionService.adjustStock(data);
      logger.info(`Stock adjusted`, {
        ingredientId: data.ingredientId,
        newStock: data.newStock,
        reason: data.reason,
      });

      return res.status(200).json({
        message: "Stock adjusted successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/inventory/stock/bulk-adjust - Bulk adjust stock levels
   */
  async bulkAdjustStock(req: Request, res: Response, next: NextFunction) {
    try {
      const data: BulkStockAdjustmentDTO = req.body;

      const result = await this.stockTransactionService.bulkAdjustStock(data);
      logger.info(`Bulk stock adjustment completed`, {
        requested: data.adjustments.length,
        processed: result.processed,
      });

      return res.status(200).json({
        message: `${result.processed} stock adjustments processed successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/inventory/stock/bulk-deduct - Bulk deduct stock (for order processing)
   */
  async bulkDeductStock(req: Request, res: Response, next: NextFunction) {
    try {
      const data: BulkStockDeductionDTO = req.body;

      const result = await this.stockTransactionService.bulkDeductStock(data);
      logger.info(`Bulk stock deduction completed`, {
        requested: data.deductions.length,
        processed: result.processed,
      });

      return res.status(200).json({
        message: `${result.processed} stock deductions processed successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // REPORTING AND ANALYTICS ENDPOINTS
  // ===============================================

  /**
   * GET /api/inventory/reports/movement/:ingredientId - Get stock movement report
   */
  async getStockMovementReport(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const ingredientId = parseInt(req.params.ingredientId);
      const dateFrom = new Date(req.query.dateFrom as string);
      const dateTo = new Date(req.query.dateTo as string);

      const result = await this.stockTransactionService.getStockMovementReport(
        ingredientId,
        dateFrom,
        dateTo
      );
      logger.info(`Stock movement report generated`, {
        ingredientId,
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
      });

      return res.status(200).json({
        message: "Stock movement report generated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/reports/consumption - Get consumption report
   */
  async getConsumptionReport(req: Request, res: Response, next: NextFunction) {
    try {
      const dateFrom = new Date(req.query.dateFrom as string);
      const dateTo = new Date(req.query.dateTo as string);

      const result = await this.stockTransactionService.getConsumptionReport(
        dateFrom,
        dateTo
      );
      logger.info(`Consumption report generated`, {
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
        transactionCount: result.length,
      });

      return res.status(200).json({
        message: "Consumption report generated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/reports/most-consumed - Get most consumed ingredients
   */
  async getMostConsumedIngredients(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const dateFrom = new Date(req.query.dateFrom as string);
      const dateTo = new Date(req.query.dateTo as string);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

      const result =
        await this.stockTransactionService.getMostConsumedIngredients(
          dateFrom,
          dateTo,
          limit
        );
      logger.info(`Most consumed ingredients report generated`, {
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
        limit,
      });

      return res.status(200).json({
        message: "Most consumed ingredients report generated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/inventory/reports/wastage - Get wastage report
   */
  async getWastageReport(req: Request, res: Response, next: NextFunction) {
    try {
      const dateFrom = new Date(req.query.dateFrom as string);
      const dateTo = new Date(req.query.dateTo as string);

      const result = await this.stockTransactionService.getWastageReport(
        dateFrom,
        dateTo
      );
      logger.info(`Wastage report generated`, {
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
        wasteTransactions: result.length,
      });

      return res.status(200).json({
        message: "Wastage report generated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // AVAILABILITY CHECK ENDPOINTS (untuk integration dengan menu/order)
  // ===============================================

  /**
   * POST /api/inventory/availability/check - Check ingredients availability
   */
  async checkIngredientsAvailability(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { requirements } = req.body;

      const result = await this.ingredientService.checkIngredientsAvailability(
        requirements
      );
      logger.info(`Ingredients availability checked`, {
        ingredientCount: requirements.length,
        availableCount: result.filter((r: any) => r.isAvailable).length,
      });

      return res.status(200).json({
        message: "Ingredients availability checked successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
