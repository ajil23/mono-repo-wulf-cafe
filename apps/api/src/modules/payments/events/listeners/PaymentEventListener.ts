import { inject, injectable } from "tsyringe";
import { PaymentRepository } from "../../repositories/PaymentRepository";
import { OrderCanceledEvent } from "../../../orders/events/OrderEvents";
import logger from "../../../../common/utils/logger";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
  PaymentInitiatedEvent,
  PaymentRefundedEvent,
} from "../PaymentEvents";
import {
  SocketEvent,
  SocketRoom,
  SocketService,
} from "../../../../common/socket";

@injectable()
export class PaymentEventListener {
  constructor(
    @inject(PaymentRepository) private paymentRepository: PaymentRepository,
    @inject(SocketService) private socketService: SocketService
  ) {}

  // ===============================================
  // CROSS-MODULE EVENT CONSUMPTION
  // ===============================================

  async handleOrderCanceled(event: OrderCanceledEvent): Promise<void> {
    try {
      const payments = await this.paymentRepository.findByOrderId(
        event.orderId
      );
      const successfulPayments = payments.filter((p) => p.status === "SUCCESS");

      if (successfulPayments.length === 0) {
        logger.info("No successful payments found for canceled order", {
          orderId: event.orderId,
        });
        return;
      }

      for (const payment of successfulPayments) {
        logger.info("Payment requires refund processing for canceled order", {
          paymentId: payment.id,
          orderId: event.orderId,
          amount: Number(payment.amount),
          method: payment.method,
          cancelationReason: event.cancelationReason,
        });
      }

      logger.info("Payment refund requirements logged for canceled order", {
        orderId: event.orderId,
        paymentsRequiringRefund: successfulPayments.length,
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling order cancellation for payments", {
        error: message,
        orderId: event.orderId,
      });
    }
  }

  // ===============================================
  // PAYMENT MODULE EVENT HANDLERS
  // ===============================================

  async handlePaymentInitiated(event: PaymentInitiatedEvent): Promise<void> {
    try {
      logger.info("Payment initiated", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        reservationId: event.reservationId,
        method: event.method,
        amount: event.amount,
        gatewayRef: event.gatewayRef,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.PAYMENT_INITIATED,
        data: {
          paymentId: event.paymentId,
          orderId: event.orderId,
          reservationId: event.reservationId,
          method: event.method,
          amount: event.amount,
          gatewayRef: event.gatewayRef,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment initiation event", {
        error: message,
        paymentId: event.paymentId,
      });
    }
  }

  /**
   * Handle payment completion - coordinate with order processing
   */
  async handlePaymentCompleted(event: PaymentCompletedEvent): Promise<void> {
    try {
      logger.info("Payment completed successfully", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        reservationId: event.reservationId,
        method: event.method,
        amount: event.amount,
        gatewayRef: event.gatewayRef,
        paidAt: event.paidAt,
      });

      // OrderService integration - confirm order payment
      if (event.orderId) {
        logger.info("Payment completion will trigger order confirmation", {
          paymentId: event.paymentId,
          orderId: event.orderId,
        });
      }

      // FUTURE: When reservation service ready
      if (event.reservationId) {
        logger.info("Payment completion for reservation", {
          paymentId: event.paymentId,
          reservationId: event.reservationId,
        });
      }

      this.socketService.broadcastToRooms(
        [SocketRoom.MANAGEMENT, SocketRoom.STAFF],
        {
          type: SocketEvent.PAYMENT_COMPLETED,
          data: {
            paymentId: event.paymentId,
            orderId: event.orderId,
            reservationId: event.reservationId,
            method: event.method,
            amount: event.amount,
            paidAt: event.paidAt,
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

      logger.error("Error handling payment completion event", {
        error: message,
        paymentId: event.paymentId,
      });
    }
  }

  /**
   * Handle payment failure - coordinate with order cancellation
   */
  async handlePaymentFailed(event: PaymentFailedEvent): Promise<void> {
    try {
      logger.info("Payment failed", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        reservationId: event.reservationId,
        method: event.method,
        amount: event.amount,
        failureReason: event.failureReason,
        gatewayRef: event.gatewayRef,
      });

      // OrderService integration - handle payment failure
      if (event.orderId) {
        logger.info("Payment failure will trigger order cancellation", {
          paymentId: event.paymentId,
          orderId: event.orderId,
          failureReason: event.failureReason,
        });
      }

      // FUTURE: When reservation service ready
      if (event.reservationId) {
        logger.info("Payment failure for reservation", {
          paymentId: event.paymentId,
          reservationId: event.reservationId,
          failureReason: event.failureReason,
        });
      }

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.PAYMENT_FAILED,
        data: {
          paymentId: event.paymentId,
          orderId: event.orderId,
          reservationId: event.reservationId,
          method: event.method,
          amount: event.amount,
          failureReason: event.failureReason,
          gatewayRef: event.gatewayRef,
          requiresAction: true, // Flag untuk follow-up
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment failure event", {
        error: message,
        paymentId: event.paymentId,
      });
    }
  }

  /**
   * Handle payment refund - simple tracking and audit
   */
  async handlePaymentRefunded(event: PaymentRefundedEvent): Promise<void> {
    try {
      logger.info("Payment refunded", {
        paymentId: event.paymentId,
        orderId: event.orderId,
        reservationId: event.reservationId,
        originalAmount: event.originalAmount,
        refundAmount: event.refundAmount,
        refundReason: event.refundReason,
        refundedByStaffId: event.refundedByStaffId,
      });

      this.socketService.broadcastToRoom(SocketRoom.MANAGEMENT, {
        type: SocketEvent.PAYMENT_REFUNDED,
        data: {
          paymentId: event.paymentId,
          orderId: event.orderId,
          reservationId: event.reservationId,
          refundAmount: event.refundAmount,
          refundReason: event.refundReason,
          refundedByStaffId: event.refundedByStaffId,
        },
      });
    } catch (error: unknown) {
      let message = "Unknown error";
      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      }

      logger.error("Error handling payment refund event", {
        error: message,
        paymentId: event.paymentId,
      });
    }
  }
}
