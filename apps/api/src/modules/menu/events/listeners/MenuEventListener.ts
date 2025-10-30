import { inject, injectable } from "tsyringe";
import RedisService from "../../../../config/redis";
import logger from "../../../../common/utils/logger";
import { MenuRepository } from "../../repositories/MenuRepository";
import { StockTransactionCreatedEvent } from "../../../inventory/events/InventoryEvents";
import { MenuIngredientsChangedEvent } from "../MenuEvents";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../../orders/events/OrderEvents";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";
import { MenuInventoryIntegrationService } from "../../services/MenuInventoryIntegrationService";

@injectable()
export class MenuEventListener {
  constructor(
    @inject(MenuRepository) private menuRepository: MenuRepository,
    @inject(RedisService) private redisService: RedisService,
    @inject(SocketService) private socketService: SocketService,
    @inject(MenuInventoryIntegrationService)
    private menuInventoryIntegrationService: MenuInventoryIntegrationService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      logger.info("Order created - menu popularity tracking", {
        orderId: event.orderId,
        itemCount: event.itemCount,
        totalAmount: event.totalAmount,
        source: event.source,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order created for menu analytics", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent
  ): Promise<void> {
    try {
      logger.info("Order status changed - menu workflow tracking", {
        orderId: event.orderId,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order status change for menu tracking", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      logger.info("Order canceled - menu analytics cleanup", {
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

      logger.error("Error handling order canceled for menu analytics", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleStockTransactionCreated(
    event: StockTransactionCreatedEvent
  ): Promise<void> {
    try {
      logger.info("Processing stock change for menu availability update", {
        transactionId: event.transactionId,
        ingredientId: event.ingredientId,
        ingredientName: event.ingredientName,
        change: event.change,
        newStock: event.newStock,
      });

      const affectedMenuItems = await this.menuRepository.findByIngredientId(
        event.ingredientId
      );

      if (affectedMenuItems.length === 0) {
        logger.debug("No menu items affected by ingredient stock change", {
          ingredientId: event.ingredientId,
          ingredientName: event.ingredientName,
        });
        return;
      }

      // Track items that changed availability status
      const itemsWithChangedAvailability: Array<{
        id: number;
        name: string;
        category: string | undefined;
        oldAvailability: boolean;
        newAvailability: boolean;
      }> = [];

      // Check each affected menu item for availability change
      for (const item of affectedMenuItems) {
        try {
          const cacheKey = `menu:availability:${item.id}`;

          // Get old availability from cache
          let oldAvailabilityData: {
            isAvailable: boolean;
            unavailableIngredients: string[];
          } | null = null;

          try {
            oldAvailabilityData = await this.redisService.get<{
              isAvailable: boolean;
              unavailableIngredients: string[];
            }>(cacheKey);
          } catch (cacheError) {
            logger.warn("Failed to read old availability from cache", {
              menuItemId: item.id,
              cacheKey,
            });
          }

          // Assume available if no cache (first time check or cache expired)
          const oldIsAvailable = oldAvailabilityData?.isAvailable ?? true;

          // Calculate new availability (this will also update cache)
          const newAvailabilityResult =
            await this.menuInventoryIntegrationService.checkSingleItemAvailability(
              item.id
            );
          const newIsAvailable = newAvailabilityResult.isAvailable;

          // Compare old vs new
          if (oldIsAvailable !== newIsAvailable) {
            itemsWithChangedAvailability.push({
              id: item.id,
              name: item.name,
              category: item.category?.name,
              oldAvailability: oldIsAvailable,
              newAvailability: newIsAvailable,
            });

            logger.info("Menu item availability changed", {
              menuItemId: item.id,
              menuItemName: item.name,
              oldAvailability: oldIsAvailable,
              newAvailability: newIsAvailable,
              ingredientName: event.ingredientName,
              stockChange: event.change,
              newStock: event.newStock,
            });
          } else {
            logger.debug("Menu item availability unchanged (no broadcast)", {
              menuItemId: item.id,
              menuItemName: item.name,
              isAvailable: newIsAvailable,
              ingredientName: event.ingredientName,
            });
          }
        } catch (availabilityError) {
          logger.error("Error checking menu item availability", {
            menuItemId: item.id,
            error:
              availabilityError instanceof Error
                ? availabilityError.message
                : String(availabilityError),
          });
        }
      }

      // BROADCAST TO CUSTOMERS: Only if availability actually changed
      if (itemsWithChangedAvailability.length > 0) {
        const itemsBecameUnavailable = itemsWithChangedAvailability.filter(
          (item) => !item.newAvailability
        );
        const itemsBecameAvailable = itemsWithChangedAvailability.filter(
          (item) => item.newAvailability
        );

        this.socketService.broadcastToRoom(SocketRoom.CUSTOMERS, {
          type: SocketEvent.MENU_AVAILABILITY_CHANGED,
          data: {
            changedItems: itemsWithChangedAvailability.map((item) => ({
              id: item.id,
              name: item.name,
              category: item.category,
              isAvailable: item.newAvailability,
            })),
            summary: {
              totalChanged: itemsWithChangedAvailability.length,
              becameUnavailable: itemsBecameUnavailable.length,
              becameAvailable: itemsBecameAvailable.length,
            },

            message:
              itemsBecameUnavailable.length > 0
                ? `${itemsBecameUnavailable.length} menu item(s) now unavailable`
                : `${itemsBecameAvailable.length} menu item(s) now available`,
          },
        });

        logger.info("Broadcasted availability change to customers", {
          ingredientName: event.ingredientName,
          changedItemsCount: itemsWithChangedAvailability.length,
          becameUnavailable: itemsBecameUnavailable.length,
          becameAvailable: itemsBecameAvailable.length,
        });
      } else {
        logger.debug(
          "No availability change detected - skipping customer broadcast",
          {
            ingredientId: event.ingredientId,
            ingredientName: event.ingredientName,
            affectedMenuItems: affectedMenuItems.length,
            stockChange: event.change,
            newStock: event.newStock,
          }
        );
      }

      // BROADCAST TO STAFF: Always notify about stock changes (for monitoring)
      this.socketService.broadcastToRoom(SocketRoom.STAFF, {
        type: SocketEvent.STOCK_TRANSACTION_CREATED,
        data: {
          transactionId: event.transactionId,
          ingredientId: event.ingredientId,
          ingredientName: event.ingredientName,
          stockChange: event.change,
          newStock: event.newStock,
          affectedMenuItems: affectedMenuItems.map((item) => ({
            id: item.id,
            name: item.name,
            category: item.category?.name,
          })),
          availabilityChangedCount: itemsWithChangedAvailability.length,
          message: `${event.ingredientName} stock ${
            event.change >= 0 ? "increased" : "decreased"
          } by ${Math.abs(event.change)} (${
            affectedMenuItems.length
          } menu items affected)`,
        },
      });

      logger.info("Stock change notification sent to staff", {
        ingredientName: event.ingredientName,
        stockChange: event.change,
        newStock: event.newStock,
        affectedMenuItems: affectedMenuItems.length,
        availabilityChanged: itemsWithChangedAvailability.length,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error(
        "Error handling stock transaction for menu availability update",
        {
          error: message,
          transactionId: event.transactionId,
          ingredientId: event.ingredientId,
          ingredientName: event.ingredientName,
        }
      );
    }
  }

  // ===============================================
  // MENU MODULE EVENT HANDLERS
  // ===============================================

  async handleMenuIngredientsChanged(
    event: MenuIngredientsChangedEvent
  ): Promise<void> {
    try {
      logger.info("Menu ingredients composition changed", {
        menuItemId: event.menuItemId,
        menuItemName: event.menuItemName,
        changeType: event.changeType,
        affectedIngredients: event.affectedIngredientIds.length,
      });

      // Invalidate availability cache untuk menu item yang berubah ingredient composition
      const cacheKey = `menu:availability:${event.menuItemId}`;
      await this.redisService.del(cacheKey);

      logger.debug(
        "Menu availability cache invalidated due to ingredient change",
        {
          menuItemId: event.menuItemId,
          menuItemName: event.menuItemName,
          changeType: event.changeType,
        }
      );
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling menu ingredients change event", {
        error: message,
        menuItemId: event.menuItemId,
        changeType: event.changeType,
      });
    }
  }
}
