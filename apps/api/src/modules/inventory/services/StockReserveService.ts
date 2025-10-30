import { inject, injectable } from "tsyringe";
import DatabaseService from "../../../config/db";
import { IngredientRepository } from "../repositories/IngredientRepository";
import { StockTransactionRepository } from "../repositories/StockTransactionRepository";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import { WorkflowError, NotFoundError } from "../../../common/errors";
import {
  LowStockDetectedEvent,
  StockTransactionCreatedEvent,
} from "../events/InventoryEvents";
import {
  StockReservedEvent,
  StockReserveFailedEvent,
  StockReserveConvertedEvent,
  StockReserveReleasedEvent,
} from "../events/StockReserveEvent";
import {
  ReserveStockResponseDTO,
  InsufficientStockItemDTO,
  StockReservationItemDTO,
} from "../dtos/InventoryDTOs";
import { InventoryMapper } from "../mappers/InventoryMapper";
import logger from "../../../common/utils/logger";

@injectable()
export class StockReserveService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(IngredientRepository)
    private ingredientRepository: IngredientRepository,
    @inject(StockTransactionRepository)
    private stockTransactionRepository: StockTransactionRepository,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  async reserveStockForOrder(
    orderId: number,
    requirements: Array<{
      ingredientId: number;
      quantity: number;
    }>,
    expiryMinutes: number
  ): Promise<ReserveStockResponseDTO> {
    let success: boolean;
    let reservations: StockReservationItemDTO[] | undefined;
    let insufficientIngredients: InsufficientStockItemDTO[] | undefined;
    let expiresAt: Date | undefined;

    // Step 1: Atomic transaction (NO EVENTS inside)
    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const ingredientIds = requirements.map((r) => r.ingredientId);
        const ingredients = await this.ingredientRepository.findByIds(
          ingredientIds,
          tx
        );

        const insufficient: InsufficientStockItemDTO[] = [];

        for (const req of requirements) {
          const ingredient = ingredients.find(
            (ing) => ing.id === req.ingredientId
          );

          if (!ingredient) {
            throw new NotFoundError("Ingredient", req.ingredientId);
          }

          const currentStock = ingredient.currentStock;

          if (currentStock < req.quantity) {
            insufficient.push({
              ingredientId: ingredient.id,
              ingredientName: ingredient.name,
              required: req.quantity,
              available: currentStock,
            });
          }
        }

        if (insufficient.length > 0) {
          logger.warn("Stock reserve failed - insufficient stock", {
            orderId,
            insufficient,
          });

          return {
            success: false,
            insufficientIngredients: insufficient,
            reservations: undefined,
            expiresAt: undefined,
          };
        }

        const expiryDate = new Date();
        expiryDate.setMinutes(expiryDate.getMinutes() + expiryMinutes);

        const reserves =
          await this.stockTransactionRepository.batchCreateReserves(
            requirements.map((req) => ({
              ingredientId: req.ingredientId,
              quantity: req.quantity,
              orderId,
              expiresAt: expiryDate,
            })),
            tx
          );

        // Get the ingredients to access their current stock
        const reserveIngredientIds = reserves.map((r) => r.ingredientId);
        const reserveIngredients = await this.ingredientRepository.findByIds(
          reserveIngredientIds,
          tx
        );

        // Enhance reserves with ingredient information for the mapper
        const reservesWithIngredients = reserves.map((reserve) => {
          const ingredient = reserveIngredients.find(
            (ing) => ing.id === reserve.ingredientId
          );
          return {
            ...reserve,
            ingredient: ingredient || { name: "Unknown" },
          };
        });

        for (const reserve of reserves) {
          const ingredient = reserveIngredients.find(
            (ing) => ing.id === reserve.ingredientId
          );
          if (!ingredient) {
            throw new NotFoundError("Ingredient", reserve.ingredientId);
          }
          const newStock = ingredient.currentStock + reserve.change;
          await this.ingredientRepository.updateStock(
            reserve.ingredientId,
            newStock,
            tx
          );
        }

        const reservationItems = InventoryMapper.toStockReservationItemDTOs(
          reservesWithIngredients
        );

        logger.info("Stock reserved successfully for order", {
          orderId,
          reservationCount: reservationItems.length,
          expiryDate,
        });

        return {
          success: true,
          reservations: reservationItems,
          insufficientIngredients: undefined,
          expiresAt: expiryDate,
        };
      }
    );

    // Step 2: Extract results from transaction
    success = transactionResult.success;
    reservations = transactionResult.reservations;
    insufficientIngredients = transactionResult.insufficientIngredients;
    expiresAt = transactionResult.expiresAt;

    // Step 3: Emit events OUTSIDE transaction (safe from rollback)
    if (!success && insufficientIngredients) {
      const failedEvent = new StockReserveFailedEvent(
        orderId,
        "Insufficient stock available",
        insufficientIngredients
      );

      try {
        await this.eventBus.publish(StockReserveFailedEvent.name, failedEvent);
        logger.info("StockReserveFailedEvent emitted successfully", {
          orderId,
          insufficientCount: insufficientIngredients.length,
        });
      } catch (eventError) {
        logger.error("Failed to emit StockReserveFailedEvent", {
          orderId,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      return InventoryMapper.toReserveStockResponseDTO(
        orderId,
        false,
        undefined,
        insufficientIngredients
      );
    } else if (success && reservations && expiresAt) {
      const reservedEvent = new StockReservedEvent(
        orderId,
        reservations,
        expiresAt
      );

      try {
        await this.eventBus.publish(StockReservedEvent.name, reservedEvent);
        logger.info("StockReservedEvent emitted successfully", {
          orderId,
          reservationCount: reservations.length,
        });
      } catch (eventError) {
        logger.error("Failed to emit StockReservedEvent", {
          orderId,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      return InventoryMapper.toReserveStockResponseDTO(
        orderId,
        true,
        reservations,
        undefined,
        expiresAt
      );
    } else {
      // Fallback case - should not occur under normal circumstances
      return InventoryMapper.toReserveStockResponseDTO(
        orderId,
        false,
        undefined,
        undefined
      );
    }
  }

  async convertReserveToDeduct(
    orderId: number,
    orderItems: Array<{ id: number; menuItemId: number }>
  ): Promise<void> {
    let convertedReservations:
      | Array<{
          reserveTransactionId: number;
          deductTransactionId: number;
          ingredientId: number;
          ingredientName: string;
          quantity: number;
          newStock: number;
        }>
      | undefined;

    // Step 1: Atomic transaction (NO EVENTS inside)
    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const reserves =
          await this.stockTransactionRepository.findActiveReservesByOrderId(
            orderId,
            tx
          );

        if (reserves.length === 0) {
          // Check if already converted (idempotent)
          const reserveSummary =
            await this.stockTransactionRepository.getReserveSummary(
              orderId,
              tx
            );

          if (reserveSummary.convertedReserves > 0) {
            logger.info("Reserves already converted (idempotent)", { orderId });
            return { convertedReservations: undefined };
          }

          throw new WorkflowError(
            "RESERVED/EXPIRED",
            "convert reserves to deductions"
          );
        }

        // 2. Convert each reserve to deduct
        const conversions: Array<{
          reserveTransactionId: number;
          deductTransactionId: number;
          ingredientId: number;
          ingredientName: string;
          quantity: number;
          newStock: number;
        }> = [];

        const ingredientIds = [...new Set(reserves.map((r) => r.ingredientId))];
        const ingredients = await this.ingredientRepository.findByIds(
          ingredientIds,
          tx
        );
        const ingredientMap = new Map(ingredients.map((i) => [i.id, i]));

        for (const reserve of reserves) {
          const refOrderItemIds = orderItems.map((oi) => oi.id);

          const ingredient = ingredientMap.get(reserve.ingredientId);

          const { reserveTransaction, deductTransaction } =
            await this.stockTransactionRepository.convertReserveToDeduct(
              reserve.id,
              refOrderItemIds,
              tx
            );

          conversions.push({
            reserveTransactionId: reserveTransaction.id,
            deductTransactionId: deductTransaction.id,
            ingredientId: reserve.ingredientId,
            ingredientName: ingredient?.name ?? "Unknown",
            quantity: Math.abs(reserve.change),
            newStock: ingredient?.currentStock ?? 0,
          });
        }

        logger.info("Reserves converted to deductions successfully", {
          orderId,
          convertedCount: conversions.length,
        });

        return { convertedReservations: conversions };
      }
    );

    // Step 2: Extract results from transaction
    convertedReservations = transactionResult.convertedReservations;

    // Step 3: Emit events OUTSIDE transaction (safe from rollback)
    if (convertedReservations && convertedReservations.length > 0) {
      const convertedEvent = new StockReserveConvertedEvent(
        orderId,
        convertedReservations
      );

      try {
        await this.eventBus.publish(
          StockReserveConvertedEvent.name,
          convertedEvent
        );

        logger.info("StockReserveConvertedEvent emitted successfully", {
          orderId,
          convertedCount: convertedReservations.length,
        });
      } catch (eventError) {
        logger.error("Failed to emit StockReserveConvertedEvent", {
          orderId,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      if (convertedReservations && convertedReservations.length > 0) {
        for (const conversion of convertedReservations) {
          try {
            const stockTxEvent = new StockTransactionCreatedEvent(
              conversion.deductTransactionId,
              conversion.ingredientId,
              conversion.ingredientName,
              -conversion.quantity,
              conversion.newStock,
              "Stock deduction from order (converted from reserve)",
              orderItems.map((oi) => oi.id) || null,
              null
            );

            await this.eventBus.publish(
              StockTransactionCreatedEvent.name,
              stockTxEvent
            );

            const ingredient = await this.ingredientRepository.findById(
              conversion.ingredientId
            );

            if (ingredient && ingredient.lowStockAlert) {
              if (
                conversion.newStock <= ingredient.lowStockAlert &&
                conversion.newStock > 0
              ) {
                const severity =
                  conversion.newStock <= ingredient.lowStockAlert * 0.3
                    ? "CRITICAL"
                    : "WARNING";

                const lowStockEvent = new LowStockDetectedEvent(
                  ingredient.id,
                  ingredient.name,
                  conversion.newStock,
                  ingredient.lowStockAlert,
                  ingredient.unit,
                  severity
                );

                await this.eventBus.publish(
                  LowStockDetectedEvent.name,
                  lowStockEvent
                );

                logger.warn("Low stock detected after order deduction", {
                  ingredientId: ingredient.id,
                  ingredientName: ingredient.name,
                  currentStock: conversion.newStock,
                  threshold: ingredient.lowStockAlert,
                  severity,
                });
              }
            }
          } catch (eventError) {
            logger.error("Failed to emit events for deduction", {
              orderId,
              ingredientId: conversion.ingredientId,
              error:
                eventError instanceof Error
                  ? eventError.message
                  : String(eventError),
            });
          }
        }
      }

      logger.info(
        "All StockTransactionCreatedEvents emitted for order deductions",
        {
          orderId,
          count: convertedReservations.length,
        }
      );
    }
  }

  async releaseReserveForOrder(
    orderId: number,
    reason: "PAYMENT_FAILED" | "PAYMENT_EXPIRED" | "ORDER_CANCELED"
  ): Promise<void> {
    let releasedReservations: StockReservationItemDTO[] | undefined;

    // Step 1: Atomic transaction (NO EVENTS inside)
    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const reserves =
          await this.stockTransactionRepository.findActiveReservesByOrderId(
            orderId,
            tx
          );

        if (reserves.length === 0) {
          logger.info("No active reserves to release", { orderId, reason });
          return { releasedReservations: undefined };
        }

        // Get ingredients to access their current stock for restoration
        const reserveIngredientIds = reserves.map((r) => r.ingredientId);
        const reserveIngredients = await this.ingredientRepository.findByIds(
          reserveIngredientIds,
          tx
        );

        // Enhance reserves with ingredient information for the mapper
        const reservesWithIngredients = reserves.map((reserve) => {
          const ingredient = reserveIngredients.find(
            (ing) => ing.id === reserve.ingredientId
          );
          return {
            ...reserve,
            ingredient: ingredient || { name: "Unknown", currentStock: 0 },
          };
        });

        const reservationItems = InventoryMapper.toStockReservationItemDTOs(
          reservesWithIngredients
        );

        for (const reserve of reserves) {
          await this.stockTransactionRepository.releaseReserve(
            reserve.id,
            reason,
            tx
          );

          const ingredient = reserveIngredients.find(
            (ing) => ing.id === reserve.ingredientId
          );
          if (!ingredient) {
            throw new NotFoundError("Ingredient", reserve.ingredientId);
          }

          const restoredStock =
            ingredient.currentStock + Math.abs(reserve.change);
          await this.ingredientRepository.updateStock(
            reserve.ingredientId,
            restoredStock,
            tx
          );
        }

        logger.info("Reserves released and stock restored", {
          orderId,
          reason,
          releasedCount: reservationItems.length,
        });

        return { releasedReservations: reservationItems };
      }
    );

    // Step 2: Extract results from transaction
    releasedReservations = transactionResult.releasedReservations;

    // Step 3: Emit events OUTSIDE transaction (safe from rollback)
    if (releasedReservations && releasedReservations.length > 0) {
      const releasedEvent = new StockReserveReleasedEvent(
        orderId,
        reason,
        releasedReservations
      );

      try {
        await this.eventBus.publish(
          StockReserveReleasedEvent.name,
          releasedEvent
        );

        logger.info("StockReserveReleasedEvent emitted successfully", {
          orderId,
          reason,
          releasedCount: releasedReservations.length,
        });
      } catch (eventError) {
        logger.error("Failed to emit StockReserveReleasedEvent", {
          orderId,
          reason,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }
  }

  async autoReleaseExpiredReserves(): Promise<number> {
    const expiredReserves =
      await this.stockTransactionRepository.findExpiredReserves();

    if (expiredReserves.length === 0) {
      return 0;
    }

    logger.info("Found expired reserves to auto-release", {
      count: expiredReserves.length,
    });

    const orderIds = [...new Set(expiredReserves.map((r) => r.orderId))];

    for (const orderId of orderIds) {
      if (!orderId) continue;

      try {
        await this.releaseReserveForOrder(orderId, "PAYMENT_EXPIRED");
      } catch (error) {
        logger.error("Failed to auto-release expired reserve", {
          orderId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return orderIds.length;
  }
}
