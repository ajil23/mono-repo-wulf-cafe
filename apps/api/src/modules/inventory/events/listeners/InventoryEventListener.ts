import { inject, injectable } from "tsyringe";
import { IngredientRepository } from "../../repositories/IngredientRepository";
import {
  LowStockDetectedEvent,
  StockTransactionCreatedEvent,
} from "../InventoryEvents";
import {
  StockReservedEvent,
  StockReserveFailedEvent,
  StockReserveConvertedEvent,
  StockReserveReleasedEvent,
} from "../StockReserveEvent";
import {
  OrderCreatedEvent,
  OrderCanceledEvent,
} from "../../../orders/events/OrderEvents";
import logger from "../../../../common/utils/logger";
import { PaymentCompletedEvent } from "../../../payments/events/PaymentEvents";
import { StockTransactionRepository } from "../../repositories/StockTransactionRepository";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";

@injectable()
export class InventoryEventListener {
  constructor(
    @inject(IngredientRepository)
    private ingredientRepository: IngredientRepository,
    @inject(StockTransactionRepository)
    private stockTransactionRepistory: StockTransactionRepository,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      logger.info("Order created - inventory demand tracking", {
        orderId: event.orderId,
        itemCount: event.itemCount,
        totalAmount: event.totalAmount,
        source: event.source,
      });

      // FUTURE IMPLEMENTATION: When kitchen module ready
      // Update real-time ingredient usage projections
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order created for inventory tracking", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      logger.info("Order canceled - inventory restoration tracking", {
        orderId: event.orderId,
        cancelationReason: event.cancelationReason,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order canceled for inventory tracking", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handlePaymentCompleted(event: PaymentCompletedEvent): Promise<void> {
    try {
      logger.info("Payment completed - securing stock reserves", {
        orderId: event.orderId,
        paymentId: event.paymentId,
        amount: event.amount,
      });

      const updatedCount =
        await this.stockTransactionRepistory.secureReservesByOrderId(
          event.orderId
        );

      logger.info("Stock reserves secured (no auto-expire)", {
        orderId: event.orderId,
        updatedReserves: updatedCount,
      });
    } catch (error: unknown) {
      let message =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Unknown error";

      logger.error("Error securing stock reserves after payment", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  // ===============================================
  // RESERVATION MODULE EVENT HANDLERS
  // ===============================================

  async handleStockReserved(event: StockReservedEvent): Promise<void> {
    try {
      logger.info("Stock reserved for order", {
        orderId: event.orderId,
        reservationCount: event.reservations.length,
        expiresAt: event.expiresAt,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.STOCK_RESERVED,
        data: {
          orderId: event.orderId,
          reservations: event.reservations.map((r) => ({
            ingredientName: r.ingredientName,
            quantity: r.quantity,
          })),
          expiresAt: event.expiresAt,
        },
      });

      this.socketService.broadcastToRoom(SocketRoom.KITCHEN, {
        type: SocketEvent.STOCK_RESERVED,
        data: {
          orderId: event.orderId,
          reservationCount: event.reservations.length,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock reserved event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleStockReserveFailed(
    event: StockReserveFailedEvent
  ): Promise<void> {
    try {
      logger.warn("Stock reserve failed for order", {
        orderId: event.orderId,
        reason: event.reason,
        insufficientCount: event.insufficientIngredients.length,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.STOCK_RESERVE_FAILED,
        data: {
          orderId: event.orderId,
          reason: event.reason,
          insufficientIngredients: event.insufficientIngredients,
          severity: "CRITICAL",
          requiresAction: true,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock reserve failed event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleStockReserveConverted(
    event: StockReserveConvertedEvent
  ): Promise<void> {
    try {
      logger.info("Stock reserves converted to deductions", {
        orderId: event.orderId,
        convertedCount: event.convertedReservations.length,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.STOCK_RESERVE_CONVERTED,
        data: {
          orderId: event.orderId,
          convertedCount: event.convertedReservations.length,
          conversions: event.convertedReservations.map((c) => ({
            ingredientId: c.ingredientId,
            ingredientName: c.ingredientName,
            quantity: c.quantity,
          })),
        },
      });

      this.socketService.broadcastToRoom(SocketRoom.KITCHEN, {
        type: SocketEvent.STOCK_RESERVE_CONVERTED,
        data: {
          orderId: event.orderId,
          message: "Stock committed for order preparation",
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock reserve converted event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleStockReserveReleased(
    event: StockReserveReleasedEvent
  ): Promise<void> {
    try {
      logger.info("Stock reserves released", {
        orderId: event.orderId,
        reason: event.reason,
        releasedCount: event.releasedReservations.length,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.STOCK_RESERVE_RELEASED,
        data: {
          orderId: event.orderId,
          reason: event.reason,
          releasedReservations: event.releasedReservations,
        },
      });

      this.socketService.broadcastToRoom(SocketRoom.KITCHEN, {
        type: SocketEvent.STOCK_RESERVE_RELEASED,
        data: {
          orderId: event.orderId,
          reason: event.reason,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock reserve released event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleStockTransactionCreated(
    event: StockTransactionCreatedEvent
  ): Promise<void> {
    try {
      // Log stock change untuk audit dan monitoring
      logger.info("Stock transaction processed", {
        transactionId: event.transactionId,
        ingredientId: event.ingredientId,
        ingredientName: event.ingredientName,
        change: event.change,
        newStock: event.newStock,
        reason: event.reason,
        isOrderRelated:
          Array.isArray(event.refOrderItemIds) &&
          event.refOrderItemIds.length > 0,
        createdBy: event.createdBy,
      });
      if (Math.abs(event.change) > 100) {
        this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
          type: SocketEvent.STOCK_TRANSACTION_CREATED,
          data: {
            transactionId: event.transactionId,
            ingredientId: event.ingredientId,
            ingredientName: event.ingredientName,
            change: event.change,
            newStock: event.newStock,
            reason: event.reason,
            magnitude: "significant",
            refOrderItemIds: event.refOrderItemIds ?? [],
          },
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock transaction created event", {
        error: message,
        transactionId: event.transactionId,
        ingredientId: event.ingredientId,
        ingredientName: event.ingredientName,
      });
    }
  }

  async handleLowStockDetected(event: LowStockDetectedEvent): Promise<void> {
    try {
      // Log low stock alert dengan severity level
      logger.warn("Low stock alert triggered", {
        ingredientId: event.ingredientId,
        ingredientName: event.ingredientName,
        currentStock: event.currentStock,
        alertThreshold: event.alertThreshold,
        unit: event.unit,
        severity: event.severity,
        stockPercentage: Math.round(
          (event.currentStock / event.alertThreshold) * 100
        ),
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.KITCHEN, SocketRoom.MANAGEMENT],
        {
          type: SocketEvent.LOW_STOCK_ALERT,
          data: {
            ingredientId: event.ingredientId,
            ingredientName: event.ingredientName,
            currentStock: event.currentStock,
            threshold: event.alertThreshold,
            severity: event.severity,
            recommendedAction:
              event.severity === "CRITICAL"
                ? "ORDER_IMMEDIATELY"
                : "PLAN_REORDER",
          },
        }
      );
    } catch (error: unknown) {
      let message = "Unknown error";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling low stock detected event", {
        error: message,
        ingredientId: event.ingredientId,
        ingredientName: event.ingredientName,
        severity: event.severity,
      });
    }
  }

  private async checkAndBroadcastLowStock(
    ingredientId: number,
    currentStock: number
  ): Promise<void> {
    try {
      const ingredient = await this.ingredientRepository.findById(ingredientId);

      if (ingredient && ingredient.lowStockAlert) {
        // Check apakah stock sudah mencapai atau dibawah threshold
        if (currentStock <= ingredient.lowStockAlert && currentStock > 0) {
          // Calculate severity berdasarkan percentage dari threshold
          const severity = this.calculateStockSeverity(
            currentStock,
            ingredient.lowStockAlert
          );

          this.socketService.broadcastToRooms(
            [SocketRoom.KITCHEN, SocketRoom.MANAGEMENT],
            {
              type: SocketEvent.LOW_STOCK_ALERT,
              data: {
                ingredientId: ingredient.id,
                ingredientName: ingredient.name,
                currentStock: currentStock,
                threshold: ingredient.lowStockAlert,
                severity: severity,
                recommendedAction:
                  severity === "CRITICAL"
                    ? "ORDER_IMMEDIATELY"
                    : "PLAN_REORDER",
              },
            }
          );
        }
      }
    } catch (error: unknown) {
      let message = "Unknown error";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }
      logger.error("Error checking low stock condition", {
        error: message,
        ingredientId,
        currentStock,
      });
    }
  }

  private calculateStockSeverity(
    currentStock: number,
    threshold: number
  ): "WARNING" | "CRITICAL" {
    const percentage = (currentStock / threshold) * 100;
    return percentage <= 30 ? "CRITICAL" : "WARNING";
  }
}
