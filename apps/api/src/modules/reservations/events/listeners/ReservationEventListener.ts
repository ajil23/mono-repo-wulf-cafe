import { inject, injectable } from "tsyringe";
import { ReservationRepository } from "../../repositories/ReservationRepository";
import { ReservationService } from "../../services/ReservationService";
import {
  ReservationCreatedEvent,
  ReservationConfirmedEvent,
  ReservationArrivedEvent,
  ReservationCanceledEvent,
  ReservationModifiedEvent,
  ReservationExpiredEvent,
  ReservationTableAssignedEvent,
  ReservationTableReleasedEvent,
} from "../ReservationEvents";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../../orders/events/OrderEvents";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
} from "../../../payments/events/PaymentEvents";
import {
  TablesCleanupCompletedEvent,
  TableStatusChangedEvent,
} from "../../../tables/events/TableEvents";
import logger from "../../../../common/utils/logger";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";
import { ReservationStatus } from "../../../../../prisma/generated/prisma";

@injectable()
export class ReservationEventListener {
  constructor(
    @inject(ReservationRepository)
    private reservationRepository: ReservationRepository,
    @inject(ReservationService) private reservationService: ReservationService,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    try {
      // Only handle reservation orders
      if (event.source !== "RESERVATION" || !event.reservationId) {
        return;
      }

      logger.info("Order created for reservation - tracking", {
        orderId: event.orderId,
        reservationId: event.reservationId,
        totalAmount: event.totalAmount,
        itemCount: event.itemCount,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order created for reservation", {
        error: message,
        orderId: event.orderId,
        reservationId: event.reservationId,
      });
    }
  }

  async handleOrderStatusChanged(
    event: OrderStatusChangedEvent
  ): Promise<void> {
    try {
      // Only handle reservation orders
      if (event.source !== "RESERVATION") {
        return;
      }

      logger.info("Reservation order status changed", {
        orderId: event.orderId,
        previousStatus: event.previousStatus,
        newStatus: event.newStatus,
      });

      // Track specific status changes relevant to reservations
      if (event.newStatus === "PENDING_ARRIVAL") {
        logger.info("Reservation order paid - awaiting customer arrival", {
          orderId: event.orderId,
          tableId: event.tableIds,
        });
      }

      if (event.newStatus === "PREPARING") {
        logger.info("Reservation order activated - customer has arrived", {
          orderId: event.orderId,
          tableId: event.tableIds,
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order status change for reservation", {
        error: message,
        orderId: event.orderId,
        newStatus: event.newStatus,
      });
    }
  }

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      // Only handle reservation orders
      if (event.source !== "RESERVATION") {
        return;
      }

      logger.info("Reservation order canceled", {
        orderId: event.orderId,
        tableId: event.tableIds,
        cancelationReason: event.cancelationReason,
        cancelationSource: event.cancelationSource,
      });

      // Khusus kalau auto-cancel karena payment expired
      if (event.cancelationSource === "PAYMENT_EXPIRED") {
        const reservation = await this.reservationRepository.findByOrderId(
          event.orderId
        );

        if (!reservation) {
          logger.warn(
            "Reservation not found for expired payment cancellation",
            { orderId: event.orderId }
          );
          return;
        }

        await this.reservationService.expireReservation({
          reservationId: reservation.id,
          reason: `Auto-cancel due to ${event.cancelationSource}`,
          canceledByStaffId: event.canceledByStaffId ?? 0, // fallback sistem
        });

        logger.info("Reservation marked as EXPIRED due to expired payment", {
          reservationId: reservation.id,
          orderId: event.orderId,
          customerName: reservation.name,
          source: event.cancelationSource,
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order canceled for reservation", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  async handlePaymentCompleted(event: PaymentCompletedEvent): Promise<void> {
    try {
      // Only handle reservation payments
      if (!event.reservationId) {
        return;
      }

      logger.info("Payment completed for reservation", {
        paymentId: event.paymentId,
        reservationId: event.reservationId,
        amount: event.amount,
        method: event.method,
      });

      // Update reservation status PENDING → CONFIRMED
      const reservation = await this.reservationRepository.findById(
        event.reservationId
      );

      if (!reservation) return;

      if (reservation.status === "PENDING") {
        await this.reservationRepository.updateStatus(
          event.reservationId,
          "CONFIRMED"
        );

        logger.info(
          "Reservation status automatically updated to CONFIRMED after payment",
          {
            reservationId: event.reservationId,
          }
        );
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment completion for reservation", {
        error: message,
        paymentId: event.paymentId,
        reservationId: event.reservationId,
      });
    }
  }

  async handlePaymentFailed(event: PaymentFailedEvent): Promise<void> {
    try {
      // Only handle reservation payments
      if (!event.reservationId) {
        return;
      }

      logger.info("Payment failed for reservation", {
        paymentId: event.paymentId,
        reservationId: event.reservationId,
        amount: event.amount,
        failureReason: event.failureReason,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment failure for reservation", {
        error: message,
        paymentId: event.paymentId,
        reservationId: event.reservationId,
      });
    }
  }

  async handleTableStatusChanged(
    event: TableStatusChangedEvent
  ): Promise<void> {
    try {
      // Check if this table change affects any reservations
      const reservations =
        await this.reservationRepository.findReservationsByTableId(
          event.tableId
        );

      if (reservations.length === 0) {
        return;
      }

      logger.info("Table status change affecting reservations", {
        tableId: event.tableId,
        tableLabel: event.label,
        newStatus: event.newStatus,
        affectedReservations: reservations.length,
      });

      // Handle specific status changes
      if (event.newStatus === "MAINTENANCE") {
        logger.warn("Table with reservations moved to maintenance", {
          tableId: event.tableId,
          tableLabel: event.label,
          affectedReservations: reservations.map((r) => ({
            id: r.id,
            customerName: r.name,
            dateFrom: r.dateFrom,
          })),
        });
      }
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling table status change for reservations", {
        error: message,
        tableId: event.tableId,
        newStatus: event.newStatus,
      });
    }
  }

  async handleTablesCleanupCompleted(
    event: TablesCleanupCompletedEvent
  ): Promise<void> {
    try {
      logger.info("Tables cleanup - checking for reservation to complete", {
        tableIds: event.tableIds,
        cleanedByStaffId: event.cleanedByStaffId,
      });

      const reservation =
        await this.reservationRepository.findActiveReservationByTableIds(
          event.tableIds
        );

      if (!reservation) {
        logger.info("No active reservation found for cleaned tables", {
          tableIds: event.tableIds,
        });
        return;
      }

      if (
        [
          ReservationStatus.COMPLETED,
          ReservationStatus.CANCELED,
          ReservationStatus.EXPIRED,
        ].includes(reservation.status)
      ) {
        logger.info("Skipping reservation - already finalized", {
          reservationId: reservation.id,
          currentStatus: reservation.status,
        });
        return;
      }

      if (
        ![ReservationStatus.CONFIRMED, ReservationStatus.ARRIVED].includes(
          reservation.status
        )
      ) {
        logger.warn("Skipping reservation - not in active status", {
          reservationId: reservation.id,
          currentStatus: reservation.status,
        });
        return;
      }

      const allTablesAvailable = reservation.reservationTables.every(
        (rt: any) => rt.table.status === "AVAILABLE"
      );

      if (!allTablesAvailable) {
        const availableCount = reservation.reservationTables.filter(
          (rt: any) => rt.table.status === "AVAILABLE"
        ).length;

        logger.info("Not all reservation tables are available yet", {
          reservationId: reservation.id,
          totalTables: reservation.reservationTables.length,
          availableTables: availableCount,
          pendingTables: reservation.reservationTables
            .filter((rt: any) => rt.table.status !== "AVAILABLE")
            .map((rt: any) => ({ id: rt.tableId, status: rt.table.status })),
        });
        return;
      }

      await this.reservationService.updateReservationStatus({
        reservationId: reservation.id,
        newStatus: ReservationStatus.COMPLETED,
        updatedByStaffId: event.cleanedByStaffId,
      });

      logger.info("Reservation completed after all tables cleaned", {
        reservationId: reservation.id,
        customerName: reservation.name,
        tableIds: reservation.reservationTables.map((rt: any) => rt.tableId),
        hadOrder: !!reservation.order,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling tables cleanup for reservation", {
        error: message,
        tableIds: event.tableIds,
      });
    }
  }

  // ===============================================
  // RESERVATION MODULE EVENT HANDLERS
  // ===============================================

  async handleReservationCreated(
    event: ReservationCreatedEvent
  ): Promise<void> {
    try {
      logger.info("Reservation created - analytics tracking", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        personCount: event.personCount,
        dateFrom: event.dateFrom,
        assignedTables: event.assignedTableIds.length,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.RESERVATION_CREATED,
        data: {
          reservationId: event.reservationId,
          customerName: event.customerName,
          personCount: event.personCount,
          dateFrom: event.dateFrom,
          dateTo: event.dateTo,
          tableIds: event.assignedTableIds,
          tableCount: event.assignedTableIds.length,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling reservation created event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationConfirmed(
    event: ReservationConfirmedEvent
  ): Promise<void> {
    try {
      logger.info("Reservation confirmed by staff", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        confirmedByStaffId: event.confirmedByStaffId,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.RESERVATION_CONFIRMED,
          data: {
            reservationId: event.reservationId,
            customerName: event.customerName,
            confirmedByStaffId: event.confirmedByStaffId,
            confirmedAt: event.timestamp,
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

      logger.error("Error handling reservation confirmed event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationArrived(
    event: ReservationArrivedEvent
  ): Promise<void> {
    try {
      logger.info("Customer arrived for reservation", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        arrivedAt: event.arrivedAt,
        actualPersonCount: event.actualPersonCount,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.STAFF, SocketRoom.MANAGEMENT],
        {
          type: SocketEvent.RESERVATION_ARRIVED,
          data: {
            reservationId: event.reservationId,
            customerName: event.customerName,
            arrivedAt: event.arrivedAt,
            actualPersonCount: event.actualPersonCount,
            action: "activate_order", // Indicator for staff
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

      logger.error("Error handling reservation arrived event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationCanceled(
    event: ReservationCanceledEvent
  ): Promise<void> {
    try {
      logger.info("Reservation canceled", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        reason: event.cancelationReason,
        canceledByStaffId: event.canceledByStaffId,
      });

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.RESERVATION_CANCELED,
          data: {
            reservationId: event.reservationId,
            customerName: event.customerName,
            reason: event.cancelationReason,
            canceledByStaffId: event.canceledByStaffId,
            canceledAt: event.timestamp,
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

      logger.error("Error handling reservation canceled event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationModified(
    event: ReservationModifiedEvent
  ): Promise<void> {
    try {
      logger.info("Reservation modified", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        modifications: event.modifications,
        modifiedByStaffId: event.modifiedByStaffId,
        reason: event.reason,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.RESERVATION_MODIFIED,
        data: {
          reservationId: event.reservationId,
          customerName: event.customerName,
          modifications: event.modifications,
          modifiedByStaffId: event.modifiedByStaffId,
          reason: event.reason,
          modifiedAt: event.timestamp,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling reservation modified event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationExpired(
    event: ReservationExpiredEvent
  ): Promise<void> {
    try {
      logger.info("Reservation expired automatically", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        expiredAt: event.expiredAt,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling reservation expired event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationTableAssigned(
    event: ReservationTableAssignedEvent
  ): Promise<void> {
    try {
      logger.info("Tables assigned to reservation", {
        reservationId: event.reservationId,
        customerName: event.customerName,
        tableIds: event.tableIds,
        assignedByStaffId: event.assignedByStaffId,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling reservation table assigned event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }

  async handleReservationTableReleased(
    event: ReservationTableReleasedEvent
  ): Promise<void> {
    try {
      logger.info("Tables released from reservation", {
        reservationId: event.reservationId,
        tableIds: event.tableIds,
        reason: event.reason,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling reservation table released event", {
        error: message,
        reservationId: event.reservationId,
      });
    }
  }
}
