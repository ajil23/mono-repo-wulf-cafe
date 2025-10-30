import { inject, injectable } from "tsyringe";
import { KitchenService } from "../../services/KitchenService";
import { KitchenMapper } from "../../mappers/KitchenMapper";
import {
  KitchenTicketCreatedEvent,
  OrderItemMarkedReadyEvent,
  OrderReadyForServingEvent,
  OrderAutoServedEvent,
} from "../KitchenEvents";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../../orders/events/OrderEvents";
import logger from "../../../../common/utils/logger";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";

@injectable()
export class KitchenEventListener {
  constructor(
    @inject(KitchenService) private kitchenService: KitchenService,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      logger.info("Order created - creating kitchen ticket", {
        orderId: event.orderId,
        source: event.source,
        tableIds: event.tableIds,
        itemCount: event.itemCount,
      });

      const createTicketDTO = KitchenMapper.fromOrderCreatedEvent(
        {
          orderId: event.orderId,
          source: event.source,
          tableIds: event.tableIds ?? [],
          reservationId: event.reservationId ?? null,
          totalAmount: event.totalAmount,
          itemCount: event.itemCount,
          createdAt: event.timestamp,
        },
        {
          tableLabels: event.tableLabels ?? [],
          customerName: event.customerName,
          notes: event.notes,
          orderItems: event.orderItems,
        }
      );

      await this.kitchenService.createKitchenTicket(createTicketDTO);

      logger.info("Kitchen ticket created successfully from order event", {
        orderId: event.orderId,
        itemCount: event.orderItems.length,
        tableIds: event.tableIds,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error creating kitchen ticket from order event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent
  ): Promise<void> {
    try {
      logger.info("Order status changed - updating kitchen workflow", {
        orderId: event.orderId,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
      });

      await this.kitchenService.handleOrderStatusChange(
        event.orderId,
        event.newStatus
      );
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order status change for kitchen", {
        error: message,
        orderId: event.orderId,
        newStatus: event.newStatus,
      });
    }
  }

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      logger.info("Order canceled - removing from kitchen", {
        orderId: event.orderId,
        cancelationReason: event.cancelationReason,
        cancelationSource: event.cancelationSource,
        source: event.source,
      });

      // Check if kitchen ticket exists before attempting to remove it
      const existingTicket = await this.kitchenService.getTicketByOrderId(event.orderId);
      
      if (!existingTicket) {
        logger.info("No kitchen ticket found for canceled order - skipping removal", {
          orderId: event.orderId,
        });
        return;
      }

      await this.kitchenService.removeKitchenTicket(event.orderId);
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order cancellation for kitchen", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  // ===============================================
  // KITCHEN MODULE EVENT HANDLERS
  // ===============================================

  async handleKitchenTicketCreated(
    event: KitchenTicketCreatedEvent
  ): Promise<void> {
    try {
      logger.info("Kitchen ticket created", {
        ticketId: event.ticketId,
        orderId: event.orderId,
        tableIds: event.tableIds,
        itemCount: event.itemCount,
      });

      this.socketService.broadcastToRoom(SocketRoom.KITCHEN, {
        type: SocketEvent.KITCHEN_TICKET_CREATED,
        data: {
          ticketId: event.ticketId,
          orderId: event.orderId,
          tableIds: event.tableIds,
          tableLabels: event.tableLabels,
          itemCount: event.itemCount,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling kitchen ticket created event", {
        error: message,
        ticketId: event.ticketId,
      });
    }
  }

  async handleOrderItemMarkedReady(
    event: OrderItemMarkedReadyEvent
  ): Promise<void> {
    try {
      logger.info("Order item marked ready in kitchen", {
        orderItemId: event.orderItemId,
        orderId: event.orderId,
        menuItemName: event.menuItemName,
        actualMinutes: event.actualMinutes,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.KITCHEN, SocketRoom.STAFF],
        {
          type: SocketEvent.ORDER_ITEM_READY,
          data: {
            orderItemId: event.orderItemId,
            orderId: event.orderId,
            menuItemName: event.menuItemName,
            actualMinutes: event.actualMinutes,
            completedByStaffId: event.completedByStaffId,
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

      logger.error("Error handling order item marked ready event", {
        error: message,
        orderItemId: event.orderItemId,
      });
    }
  }

  async handleOrderReadyForServing(
    event: OrderReadyForServingEvent
  ): Promise<void> {
    try {
      logger.info("Order ready for serving", {
        orderId: event.orderId,
        tableIds: event.tableIds,
        reservationId: event.reservationId,
        ticketId: event.ticketId,
      });

      // Broadcast ke staff & management
      this.socketService.broadcastToRooms(
        [SocketRoom.STAFF, SocketRoom.MANAGEMENT],
        {
          type: SocketEvent.ORDER_READY_FOR_SERVING,
          data: {
            orderId: event.orderId,
            tableIds: event.tableIds ?? [],
            reservationId: event.reservationId ?? null,
            tableLabels: event.tableLabels ?? [],
            ticketId: event.ticketId,
            priority: "high",
          },
        }
      );

      // === QR scan / pelanggan ===
      if (event.tableIds && event.tableIds.length > 0) {
        // kirim ke semua meja yang terkait
        for (const tableId of event.tableIds) {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_READY_FOR_SERVING,
            data: {
              orderId: event.orderId,
              message: "Your order is ready to be served!",
              tableId,
            },
          });
        }
      } else if (event.reservationId) {
        // kalau reservasi, kirim ke room reservasi
        this.socketService.broadcastToReservation(event.reservationId, {
          type: SocketEvent.ORDER_READY_FOR_SERVING,
          data: {
            orderId: event.orderId,
            message: "Your order is ready to be served!",
            reservationId: event.reservationId,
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

      logger.error("Error handling order ready for serving event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handleOrderAutoServed(event: OrderAutoServedEvent): Promise<void> {
    try {
      logger.info("Order auto-served", {
        orderId: event.orderId,
        tableIds: event.tableIds,
        reservationId: event.reservationId,
        delayMinutes: event.delayMinutes,
      });

      // Broadcast ke kitchen, staff, dan management
      this.socketService.broadcastToRooms(
        [SocketRoom.KITCHEN, SocketRoom.STAFF, SocketRoom.MANAGEMENT],
        {
          type: SocketEvent.ORDER_AUTO_SERVED,
          data: {
            orderId: event.orderId,
            tableIds: event.tableIds ?? [],
            reservationId: event.reservationId ?? null,
            delayMinutes: event.delayMinutes,
            autoServedAt: event.autoServedAt,
            reason: `Automatically served after ${event.delayMinutes} minutes`,
          },
        }
      );

      // Broadcast ke meja atau reservasi pelanggan
      if (event.tableIds && event.tableIds.length > 0) {
        for (const tableId of event.tableIds) {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_AUTO_SERVED,
            data: {
              orderId: event.orderId,
              tableId,
              message: `Your order was automatically marked as served.`,
              autoServedAt: event.autoServedAt,
            },
          });
        }
      } else if (event.reservationId) {
        this.socketService.broadcastToReservation(event.reservationId, {
          type: SocketEvent.ORDER_AUTO_SERVED,
          data: {
            orderId: event.orderId,
            reservationId: event.reservationId,
            message: `Your order was automatically marked as served.`,
            autoServedAt: event.autoServedAt,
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

      logger.error("Error handling order auto served event", {
        error: message,
        orderId: event.orderId,
      });
    }
  }
}
