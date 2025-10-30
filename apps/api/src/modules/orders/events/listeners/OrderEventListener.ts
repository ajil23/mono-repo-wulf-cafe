import { inject, injectable } from "tsyringe";
import { OrderRepository } from "../../repositories/OrderRepository";
import { OrderItemRepository } from "../../repositories/OrderItemRepository";
import { OrderService } from "../../services/OrderService";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../OrderEvents";
import { StockTransactionCreatedEvent } from "../../../inventory/events/InventoryEvents";
import {
  TablesBatchStatusUpdatedEvent,
  TablesCleanupCompletedEvent,
} from "../../../tables/events/TableEvents";
import logger from "../../../../common/utils/logger";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
} from "../../../payments/events/PaymentEvents";
import {
  OrderAutoServedEvent,
  OrderItemMarkedReadyEvent,
} from "../../../kitchen/events/KitchenEvents";
import { StockReserveReleasedEvent } from "../../../inventory/events/StockReserveEvent";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";

@injectable()
export class OrderEventListener {
  constructor(
    @inject(OrderRepository) private orderRepository: OrderRepository,
    @inject(OrderItemRepository)
    private orderItemRepository: OrderItemRepository,
    @inject(OrderService) private orderService: OrderService,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  /**
   * Handle stock transactions for order-related ingredient consumption
   * Similar to how MenuEventListener handles stock changes for cache invalidation
   */
  async handleStockTransactionCreated(
    event: StockTransactionCreatedEvent
  ): Promise<void> {
    try {
      // Only handle order-related stock transactions (negative changes with order reference)
      if (
        !Array.isArray(event.refOrderItemIds) ||
        event.refOrderItemIds.length === 0 ||
        event.change >= 0
      ) {
        return;
      }

      for (const orderItemId of event.refOrderItemIds) {
        logger.info("Order-related ingredient consumption tracked", {
          transactionId: event.transactionId,
          orderItemId,
          ingredientName: event.ingredientName,
          consumed: Math.abs(event.change),
          newStock: event.newStock,
        });
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Unknown error";

      logger.error("Error handling stock transaction for order tracking", {
        error: message,
        transactionId: event.transactionId,
        refOrderItemIds: event.refOrderItemIds ?? [],
      });
    }
  }

  async handleStockReserveReleased(
    event: StockReserveReleasedEvent
  ): Promise<void> {
    try {
      logger.info("Stock reserve released for order", {
        orderId: event.orderId,
        reason: event.reason,
        releasedAt: event.timestamp,
      });

      if (
        event.reason === "PAYMENT_EXPIRED" ||
        event.reason === "PAYMENT_FAILED"
      ) {
        await this.orderService.updateOrderStatus({
          orderId: event.orderId,
          newStatus: "CANCELED",
          updatedByStaffId: 0,
          cancelationSource: event.reason,
        });

        logger.info(
          "Order canceled due to expired payment and reserve release",
          {
            orderId: event.orderId,
            orderStatus: "CANCELED",
            reason: event.reason,
          }
        );
      } else {
        logger.info("Stock reserve released for order with different reason", {
          orderId: event.orderId,
          reason: event.reason,
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling stock reserve release for order", {
        error: message,
        orderId: event.orderId,
        reason: event.reason,
      });
    }
  }

  /**
   * Handle table status changes that affect order workflow
   * Similar to existing cross-module coordination patterns
   */
  async handleTablesBatchStatusUpdated(
    event: TablesBatchStatusUpdatedEvent
  ): Promise<void> {
    try {
      if (!event.tableIds?.length) return;

      for (const tableId of event.tableIds) {
        const hasActiveOrders =
          await this.orderRepository.hasActiveOrdersForTable(tableId);

        if (!hasActiveOrders) continue;

        logger.info("Table status change affecting orders", {
          tableId,
          newStatus: event.newStatus,
        });

        if (event.newStatus === "MAINTENANCE") {
          logger.warn("Table with active orders moved to maintenance", {
            tableId,
          });
        }

        if (event.newStatus === "AVAILABLE") {
          logger.info("Table available again — possible cleanup", { tableId });
        }
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error(
        "Error handling table status change for order coordination",
        {
          error: message,
          tableIds: event.tableIds,
          newStatus: event.newStatus,
        }
      );
    }
  }

  /**
   * Handle tables cleanup events that may affect active or served orders
   * Unified handler for both single and multiple tables
   */
  async handleTablesCleanupCompleted(
    event: TablesCleanupCompletedEvent
  ): Promise<void> {
    try {
      if (!event.tableIds?.length) return;

      logger.info("Tables cleanup - checking for orders to complete", {
        tableIds: event.tableIds,
        cleanedByStaffId: event.cleanedByStaffId,
      });

      // Ambil semua order SERVED yang berelasi ke salah satu tableId
      const servedOrders =
        await this.orderRepository.findServedOrdersByTableIds(event.tableIds);

      if (!servedOrders.length) {
        logger.info("No served orders found for cleaned tables", {
          tableIds: event.tableIds,
        });
        return;
      }

      for (const order of servedOrders) {
        const orderItems = await this.orderItemRepository.findByOrderId(
          order.id
        );
        const orderItemIds = orderItems.map((item) => item.id);

        if (orderItemIds.length > 0) {
          await this.orderItemRepository.batchUpdateStatus(
            orderItemIds,
            "COMPLETED"
          );
        }

        await this.orderService.updateOrderStatus({
          orderId: order.id,
          newStatus: "COMPLETED",
          updatedByStaffId: event.cleanedByStaffId,
        });

        const tableLabels =
          order.orderTables
            ?.map((ot: any) => ot.table?.label)
            .filter(Boolean) ?? [];

        logger.info("Order completed after table(s) cleaned", {
          orderId: order.id,
          tables: tableLabels,
        });
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : String(error ?? "Unknown error");

      logger.error("Error handling tables cleanup for orders", {
        error: message,
        tableIds: event.tableIds,
      });
    }
  }

  /**
   * Handle payment completion - audit trail dan coordination
   * Cross-module coordination: Payment → Order (audit only, direct call sudah dilakukan di PaymentService)
   */
  async handlePaymentCompleted(event: PaymentCompletedEvent): Promise<void> {
    try {
      if (!event.orderId) {
        logger.info(
          "Payment completed but no orderId - likely reservation payment",
          {
            paymentId: event.paymentId,
            reservationId: event.reservationId,
          }
        );
        return;
      }

      logger.info("Payment completion event received for order", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        amount: event.amount,
        method: event.method,
        paidAt: event.paidAt,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment completion event for order", {
        error: message,
        paymentId: event.paymentId,
        orderId: event.orderId,
      });
    }
  }

  /**
   * Handle payment failure - audit trail dan coordination
   * Cross-module coordination: Payment → Order (audit only, direct call sudah dilakukan di PaymentService)
   */
  async handlePaymentFailed(event: PaymentFailedEvent): Promise<void> {
    try {
      if (!event.orderId) {
        logger.info(
          "Payment failed but no orderId - likely reservation payment",
          {
            paymentId: event.paymentId,
            reservationId: event.reservationId,
          }
        );
        return;
      }

      logger.info("Payment failure event received for order", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        amount: event.amount,
        method: event.method,
        failureReason: event.failureReason,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment failure event for order", {
        error: message,
        paymentId: event.paymentId,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderItemMarkedReady(
    event: OrderItemMarkedReadyEvent
  ): Promise<void> {
    try {
      // Update OrderItem status to READY
      await this.orderItemRepository.updateStatus(
        event.orderItemId,
        "READY",
        event.completedByStaffId ?? undefined
      );

      // Check if all items ready untuk update Order status
      const orderItems = await this.orderItemRepository.findByOrderId(
        event.orderId
      );
      const allItemsReady = orderItems.every(
        (item) => item.status === "READY" || item.status === "SERVED"
      );

      if (allItemsReady) {
        await this.orderService.updateOrderStatus({
          orderId: event.orderId,
          newStatus: "READY",
          updatedByStaffId: event.completedByStaffId!,
        });
      }

      logger.info("Order item status updated from kitchen", {
        orderItemId: event.orderItemId,
        orderId: event.orderId,
        allItemsReady,
      });
    } catch (error) {
      logger.error("Error handling order item marked ready from kitchen", {
        error: error instanceof Error ? error.message : String(error),
        orderItemId: event.orderItemId,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderAutoServed(event: OrderAutoServedEvent): Promise<void> {
    try {
      logger.info("Order auto-served event received", {
        orderId: event.orderId,
        delayMinutes: event.delayMinutes,
      });

      const orderItems = await this.orderItemRepository.findByOrderId(
        event.orderId
      );

      const orderItemIds = orderItems.map((item) => item.id);
      if (orderItemIds.length > 0) {
        await this.orderItemRepository.batchUpdateStatus(
          orderItemIds,
          "SERVED"
        );
      }

      await this.orderService.updateOrderStatus({
        orderId: event.orderId,
        newStatus: "SERVED",
        updatedByStaffId: 0,
      });

      logger.info(
        "Order and order items updated to served from auto-serve event",
        {
          orderId: event.orderId,
          orderItemCount: orderItemIds.length,
        }
      );
    } catch (error) {
      logger.error("Error handling order auto served from kitchen", {
        error: error instanceof Error ? error.message : String(error),
        orderId: event.orderId,
      });
    }
  }

  // ===============================================
  // ORDER MODULE EVENT HANDLERS
  // ===============================================

  /**
   * Handle order creation - simple logging and audit trail
   * Following the pattern of other event listeners for internal events
   */
  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      logger.info("Order created and activated", {
        orderId: event.orderId,
        source: event.source,
        tableIds: event.tableIds,
        reservationId: event.reservationId,
        totalAmount: event.totalAmount,
        itemCount: event.itemCount,
        createdByStaffId: event.createdByStaffId,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.ORDER_CREATED,
        data: {
          orderId: event.orderId,
          source: event.source,
          tableIds: event.tableIds,
          totalAmount: event.totalAmount,
          itemCount: event.itemCount,
        },
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.ORDER_CREATED,
          data: {
            orderId: event.orderId,
            source: event.source,
            tableIds: event.tableIds,
            reservationId: event.reservationId,
            totalAmount: event.totalAmount,
            itemCount: event.itemCount,
            customerName: event.customerName,
            status: "PREPARING",
            createdAt: new Date(),
          },
        }
      );

      if (event.tableIds && event.tableIds.length > 0) {
        const estimatedTime = this.calculateEstimatedTime(event.orderItems);

        event.tableIds.forEach((tableId) => {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_CREATED,
            data: {
              orderId: event.orderId,
              message: "Your order has been confirmed!",
              totalAmount: event.totalAmount,
              estimatedTime,
            },
          });
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order creation event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  /**
   * Handle order status changes - simple tracking like TableStatusChangedEvent
   */
  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent
  ): Promise<void> {
    try {
      logger.info("Order status changed", {
        orderId: event.orderId,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
        source: event.source,
        tableIds: event.tableIds,
        changedByStaffId: event.changedByStaffId,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.ORDER_STATUS_CHANGED,
          data: {
            orderId: event.orderId,
            previousStatus: event.previousStatus,
            newStatus: event.newStatus,
            tableIds: event.tableIds,
          },
        }
      );

      if (event.tableIds && event.tableIds.length > 0) {
        const message = this.getCustomerFriendlyMessage(event.newStatus);

        event.tableIds.forEach((tableId) => {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_STATUS_CHANGED,
            data: {
              orderId: event.orderId,
              status: event.newStatus,
              message,
            },
          });
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order status change event", {
        error: message,
        orderId: event.orderId,
        newStatus: event.newStatus,
      });
    }
  }

  /**
   * Handle order cancellation - simple tracking and cleanup coordination
   */
  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      logger.info("Order canceled", {
        orderId: event.orderId,
        source: event.source,
        tableIds: event.tableIds,
        cancelationReason: event.cancelationReason,
        canceledByStaffId: event.canceledByStaffId,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF, SocketRoom.KITCHEN],
        {
          type: SocketEvent.ORDER_CANCELED,
          data: {
            orderId: event.orderId,
            tableIds: event.tableIds,
            source: event.source,
            reason: event.cancelationReason,
            canceledByStaffId: event.canceledByStaffId,
          },
        }
      );

      if (event.tableIds && event.tableIds.length > 0) {
        event.tableIds.forEach((tableId) => {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_CANCELED,
            data: {
              orderId: event.orderId,
              message: "Your order has been canceled",
              reason: event.cancelationReason || "No reason provided",
            },
          });
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order cancellation event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  // Helper methods
  private calculateEstimatedTime(orderItems: any[]): number {
    return orderItems.reduce(
      (max, item) => Math.max(max, item.estimatedMinutes || 15),
      0
    );
  }

  private getCustomerFriendlyMessage(status: string): string {
    const messages: Record<string, string> = {
      PREPARING: "Your order is being prepared",
      READY: "Your order is ready to be served!",
      SERVED: "Enjoy your meal!",
      COMPLETED: "Thank you for your order!",
    };

    return messages[status] || `Order status: ${status}`;
  }
}
