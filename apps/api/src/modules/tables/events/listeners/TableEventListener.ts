import { inject, injectable } from "tsyringe";
import { TableRepository } from "../../repositories/TableRepository";
import {
  TableStatusChangedEvent,
  TablesBatchStatusUpdatedEvent,
  QRCodeScannedEvent,
  TablesCleanupCompletedEvent,
} from "../TableEvents";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../../orders/events/OrderEvents";

import logger from "../../../../common/utils/logger";
import { TableService } from "../../services/TableService";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";

@injectable()
export class TableEventListener {
  constructor(
    @inject(TableRepository) private tableRepository: TableRepository,
    @inject(TableService) private tableService: TableService,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      if (event.tableIds) {
        logger.info("Order created at table - analytics tracking", {
          orderId: event.orderId,
          tableIds: event.tableIds,
          source: event.source,
          itemCount: event.itemCount,
          totalAmount: event.totalAmount,
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order created event for table analytics", {
        error: message,
        orderId: event.orderId,
        tableIds: event.tableIds,
      });
    }
  }

  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent
  ): Promise<void> {
    try {
      if (
        !["QR_SCAN", "WALK_IN"].includes(event.source) ||
        !event.tableIds?.length
      )
        logger.info("Order status changed for tables", {
          orderId: event.orderId,
          tableIds: event.tableIds,
          previousStatus: event.previousStatus,
          newStatus: event.newStatus,
        });

      // === CASE 1: Order dibatalkan
      if (event.newStatus === "CANCELED") {
        await (event.tableIds?.length
          ? this.tableService.handleQrOrderCanceledBatch(
              event.tableIds,
              event.orderId
            )
          : Promise.resolve());

        logger.info("Handled QR order cancellation via TableService (batch)", {
          orderId: event.orderId,
          tableIds: event.tableIds,
        });
      }

      // === CASE 2: Order selesai disajikan
      if (event.newStatus === "SERVED" && event.source === "QR_SCAN") {
        logger.info("QR order served - tables ready for cleanup", {
          orderId: event.orderId,
          tableIds: event.tableIds,
        });
      }

      // NEW: Broadcast to customers dengan guestSessionId
      if (event.tableIds?.length) {
        event.tableIds.forEach((tableId) => {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_STATUS_CHANGED,
            data: {
              orderId: event.orderId,
              status: event.newStatus,
              previousStatus: event.previousStatus,
              // CRITICAL: Include guestSessionId for filtering
              guestSessionId: event.guestSessionId,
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

      logger.error("Error handling order status change for table", {
        error: message,
        orderId: event.orderId,
        tableIds: event.tableIds,
      });
    }
  }

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      if (
        !["QR_SCAN", "WALK_IN"].includes(event.source) ||
        !event.tableIds?.length
      )
        logger.info("Order canceled at tables - analytics tracking", {
          orderId: event.orderId,
          tableIds: event.tableIds,
          cancelationReason: event.cancelationReason,
        });

      await (event.tableIds?.length
        ? this.tableService.handleQrOrderCanceledBatch(
            event.tableIds,
            event.orderId
          )
        : Promise.resolve());

      logger.info("Handled external QR order cancellation via TableService", {
        orderId: event.orderId,
        tableIds: event.tableIds,
      });

      // NEW: Broadcast to customers dengan guestSessionId
      if (event.tableIds?.length) {
        event.tableIds.forEach((tableId) => {
          this.socketService.broadcastToTable(tableId, {
            type: SocketEvent.ORDER_CANCELED,
            data: {
              orderId: event.orderId,
              cancelationReason: event.cancelationReason,
              // CRITICAL: Include guestSessionId for filtering
              guestSessionId: event.guestSessionId,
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

      logger.error("Error handling order canceled for table analytics", {
        error: message,
        orderId: event.orderId,
        tableIds: event.tableIds,
      });
    }
  }

  // ===============================================
  // TABLE MODULE EVENT HANDLERS
  // ===============================================

  async handleTableStatusChanged(
    event: TableStatusChangedEvent
  ): Promise<void> {
    try {
      // Log status change untuk audit trail dengan complete context
      logger.info("Table status changed", {
        tableId: event.tableId,
        tableLabel: event.label,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
        changedBy: event.changedBy,
        timestamp: event.timestamp,
      });

      // Update capacity metrics untuk real-time monitoring
      const metrics = await this.tableRepository.getCapacityMetrics();
      const occupancyRate =
        metrics.total > 0
          ? Math.round((metrics.occupied / metrics.total) * 100)
          : 0;

      logger.info("Updated capacity metrics after status change", {
        total: metrics.total,
        available: metrics.available,
        occupied: metrics.occupied,
        reserved: metrics.reserved,
        maintenance: metrics.maintenance,
        occupancyRate: `${occupancyRate}%`,
      });

      // FUTURE IMPLEMENTATION: Ketika order module ready
      // if (event.newStatus === 'OCCUPIED' && event.previousStatus === 'AVAILABLE') {

      // }
      //
      // if (event.newStatus === 'AVAILABLE' && event.previousStatus === 'OCCUPIED') {

      // }

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.TABLE_STATUS_CHANGED,
        data: {
          tableId: event.tableId,
          label: event.label,
          previousStatus: event.previousStatus,
          newStatus: event.newStatus,
          changedBy: event.changedBy,
          occupancyRate,
          metrics: {
            total: metrics.total,
            available: metrics.available,
            occupied: metrics.occupied,
            reserved: metrics.reserved,
            maintenance: metrics.maintenance,
          },
        },
      });

      this.socketService.broadcastToRoom(SocketRoom.STAFF, {
        type: SocketEvent.TABLE_STATUS_CHANGED,
        data: {
          tableId: event.tableId,
          label: event.label,
          newStatus: event.newStatus,
          changedBy: event.changedBy,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling table status change event", {
        error: message,
        tableId: event.tableId,
        tableLabel: event.label,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
        changedBy: event.changedBy,
      });
    }
  }

  async handleTablesBatchStatusUpdated(
    event: TablesBatchStatusUpdatedEvent
  ): Promise<void> {
    try {
      logger.info("Batch table status update completed", {
        affectedTableIds: event.tableIds,
        affectedTableCount: event.tableIds.length,
        newStatus: event.newStatus,
        successfulUpdates: event.updatedCount,
        changedBy: event.changedBy,
        timestamp: event.timestamp,
      });

      // Recalculate capacity setelah batch update
      const metrics = await this.tableRepository.getCapacityMetrics();
      const occupancyRate =
        metrics.total > 0
          ? Math.round((metrics.occupied / metrics.total) * 100)
          : 0;

      logger.info("Capacity metrics after batch update", {
        total: metrics.total,
        available: metrics.available,
        occupied: metrics.occupied,
        reserved: metrics.reserved,
        maintenance: metrics.maintenance,
        occupancyRate: `${occupancyRate}%`,
      });

      // FUTURE IMPLEMENTATION: Ketika order module ready
      // if (event.newStatus === 'MAINTENANCE') {
      //   await this.cancelAffectedReservations(event.tableIds);
      //   await this.notifyMaintenanceTeam(event.tableIds);
      // }
      //
      // if (event.newStatus === 'AVAILABLE') {
      //   await this.updateReservationAvailability();
      //   await this.notifyWaitingCustomers();
      // }
      //

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.TABLE_BATCH_UPDATED,
          data: {
            tableIds: event.tableIds,
            newStatus: event.newStatus,
            count: event.updatedCount,
            changedBy: event.changedBy,
            occupancyRate,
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

      logger.error("Error handling batch table status update event", {
        error: message,
        tableIds: event.tableIds,
        newStatus: event.newStatus,
        updatedCount: event.updatedCount,
        changedBy: event.changedBy,
      });
    }
  }

  async handleQRCodeScanned(event: QRCodeScannedEvent): Promise<void> {
    try {
      // Log scan event dengan complete context untuk analytics
      logger.info("QR code scanned", {
        tableId: event.tableId,
        tableLabel: event.tableLabel,
        qrCode: event.qrCode.substring(0, 8) + "...", // Partial QR untuk security
        hasActiveOrders: event.hasActiveOrders,
        customerIp: event.customerIp,
        timestamp: event.timestamp,
      });

      // Customer behavior analytics
      if (!event.hasActiveOrders) {
        logger.info("New customer arrived at table", {
          tableId: event.tableId,
          tableLabel: event.tableLabel,
          customerIp: event.customerIp,
          timestamp: event.timestamp,
        });
      } else {
        logger.info("Returning customer scanned QR with active orders", {
          tableId: event.tableId,
          tableLabel: event.tableLabel,
          customerIp: event.customerIp,
          timestamp: event.timestamp,
        });
      }

      // Send real-time notification ke staff dashboard
      this.socketService.broadcastToRoom(SocketRoom.STAFF, {
        type: SocketEvent.QR_SCANNED,
        data: {
          tableId: event.tableId,
          tableLabel: event.tableLabel,
          hasActiveOrders: event.hasActiveOrders,
          timestamp: event.timestamp,
          customerIp: event.customerIp?.substring(0, 10) + "...", // Partial for privacy
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling QR code scan event", {
        error: message,
        tableId: event.tableId,
        tableLabel: event.tableLabel,
        qrCode: event.qrCode.substring(0, 8) + "...",
        hasActiveOrders: event.hasActiveOrders,
        customerIp: event.customerIp,
      });
    }
  }

  async handleTablesCleanupCompleted(
    event: TablesCleanupCompletedEvent
  ): Promise<void> {
    try {
      logger.info("Batch tables cleanup completed", {
        affectedTableIds: event.tableIds,
        affectedTableCount: event.tableIds.length,
        cleanedByStaffId: event.cleanedByStaffId,
        timestamp: event.timestamp,
      });

      // Update capacity metrics after batch cleanup
      const metrics = await this.tableRepository.getCapacityMetrics();
      const occupancyRate =
        metrics.total > 0
          ? Math.round((metrics.occupied / metrics.total) * 100)
          : 0;

      logger.info("Updated capacity metrics after batch tables cleanup", {
        total: metrics.total,
        available: metrics.available,
        occupied: metrics.occupied,
        reserved: metrics.reserved,
        maintenance: metrics.maintenance,
        occupancyRate: `${occupancyRate}%`,
      });

      // Broadcast batch cleanup completion to relevant rooms
      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.TABLES_BATCH_CLEANUP_COMPLETED,
          data: {
            tableIds: event.tableIds,
            cleanedByStaffId: event.cleanedByStaffId,
            count: event.tableIds.length,
            occupancyRate,
            timestamp: event.timestamp,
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

      logger.error("Error handling tables batch cleanup completed event", {
        error: message,
        tableIds: event.tableIds,
        cleanedByStaffId: event.cleanedByStaffId,
      });
    }
  }
}
