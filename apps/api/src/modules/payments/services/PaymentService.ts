import { inject, injectable } from "tsyringe";
import { PaymentRepository } from "../repositories/PaymentRepository";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  CashPaymentDTO,
  CreatePaymentDTO,
  GatewayPaymentDTO,
  PaymentCallbackDTO,
  PaymentInitiationResponseDTO,
  PaymentPaginationDTO,
  PaymentResponseDTO,
  PaymentSearchFiltersDTO,
  QRISPaymentDTO,
} from "../dtos/PaymentDTOs";
import DatabaseService from "../../../config/db";
import {
  BusinessLogicError,
  ConflictError,
  NotFoundError,
} from "../../../common/errors";
import logger from "../../../common/utils/logger";
import { PaymentMapper } from "../mappers/PaymentMapper";
import { OrderService } from "../../orders/services/OrderService";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
  PaymentInitiatedEvent,
} from "../events/PaymentEvents";
import { PaymentGatewayService } from "./PaymentGatewayService";

@injectable()
export class PaymentService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(PaymentRepository) private paymentRepository: PaymentRepository,
    @inject(PaymentGatewayService)
    private paymentGatewayService: PaymentGatewayService,
    @inject(OrderService) private orderService: OrderService,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // CASH PAYMENT PROCESSING (IMMEDIATE CONFIRMATION)
  // ===============================================

  async processCashPayment(data: CashPaymentDTO): Promise<PaymentResponseDTO> {
    let payment: any;
    let shouldEmitCompleted = false;

    const result = await this.databaseService.transaction(async (tx) => {
      const order = await this.orderService.getOrderById(data.orderId);

      // VALIDATE ORDER STATUS

      // Check if order is cancelled or already confirmed
      if (await this.hasOrderInvalidForPayment(data.orderId)) {
        throw new BusinessLogicError(
          "Cannot process payment for cancelled or already confirmed order"
        );
      }

      // Ensure order is in PENDING status
      if (order.status !== "PENDING") {
        throw new BusinessLogicError(
          `Order must be in PENDING status. Current status: ${order.status}`
        );
      }

      // END NEW VALIDATION

      const totalAmount = Number(order.totalAmount);

      // Validate cash payment data
      if (data.receivedAmount < totalAmount) {
        throw new BusinessLogicError(
          `Insufficient cash received. Required: ${totalAmount}, Received: ${data.receivedAmount}`
        );
      }

      const expectedChange = data.receivedAmount - totalAmount;
      if (
        data.changeAmount !== undefined &&
        data.changeAmount !== expectedChange
      ) {
        throw new BusinessLogicError(
          `Change amount calculation is incorrect. Expected: ${expectedChange}, Got: ${data.changeAmount}`
        );
      }

      // Check if order already has a successful payment to prevent duplicates
      if (
        data.orderId &&
        (await this.hasSuccessfulPaymentForOrder(data.orderId))
      ) {
        throw new ConflictError("Order already has a successful payment");
      }

      // Check if reservation already has a successful payment to prevent duplicates
      if (
        data.reservationId &&
        (await this.hasSuccessfulPaymentForReservation(data.reservationId))
      ) {
        throw new ConflictError("Reservation already has a successful payment");
      }

      // Create payment record
      const paymentData: CreatePaymentDTO = {
        orderId: data.orderId,
        reservationId: data.reservationId,
        method: "CASH",
        amount: totalAmount,
        rawMeta: {
          receivedAmount: data.receivedAmount,
          changeAmount: expectedChange,
          cashierStaffId: data.cashierStaffId,
        },
      };

      const createdPayment = await this.paymentRepository.create(
        paymentData,
        tx
      );

      // mark as success
      const completedPayment = await this.paymentRepository.updateStatus(
        createdPayment.id,
        "SUCCESS",
        new Date(),
        tx
      );

      return {
        payment: completedPayment,
        shouldEmitCompleted: true,
      };
    });

    payment = result.payment;
    shouldEmitCompleted = result.shouldEmitCompleted;

    if (payment.orderId && shouldEmitCompleted) {
      try {
        await this.orderService.confirmOrderPayment(
          payment.orderId,
          payment.id
        );
        logger.info("Cash payment processed and order confirmed directly", {
          paymentId: payment.id,
          orderId: payment.orderId,
          amount: Number(payment.amount),
        });
      } catch (orderError) {
        logger.error("Failed to confirm order after cash payment", {
          paymentId: payment.id,
          orderId: payment.orderId,
          error:
            orderError instanceof Error
              ? orderError.message
              : String(orderError),
        });
        // Don't throw - payment was successful, order confirmation failure is separate concern
      }
    }

    if (shouldEmitCompleted) {
      try {
        const completedEvent = new PaymentCompletedEvent(
          payment.id,
          payment.orderId,
          payment.reservationId,
          payment.method,
          Number(payment.amount),
          payment.gatewayRef,
          payment.paidAt
        );

        await this.eventBus.publish(PaymentCompletedEvent.name, completedEvent);
      } catch (eventError) {
        logger.error("Failed to emit PaymentCompletedEvent for cash payment", {
          paymentId: payment.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    return PaymentMapper.toPaymentResponseDTO(payment);
  }

  // ===============================================
  // QRIS PAYMENT VIA XENDIT (ASYNC CONFIRMATION)
  // ===============================================

  async initiateQRISPayment(
    data: QRISPaymentDTO
  ): Promise<PaymentInitiationResponseDTO> {
    let payment: any;
    let qrisResponse: any;
    let shouldEmitInitiated = false;

    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        // Check if order already has a successful payment to prevent duplicates
        if (
          data.orderId &&
          (await this.hasSuccessfulPaymentForOrder(data.orderId))
        ) {
          throw new ConflictError("Order already has a successful payment");
        }

        // Check if reservation already has a successful payment to prevent duplicates
        if (
          data.reservationId &&
          (await this.hasSuccessfulPaymentForReservation(data.reservationId))
        ) {
          throw new ConflictError(
            "Reservation already has a successful payment"
          );
        }

        // Generate QRIS payment via Xendit
        const qrisResult = await this.paymentGatewayService.createQRISPayment({
          amount: data.amount,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
        });

        // Create payment record
        const paymentData: CreatePaymentDTO = {
          orderId: data.orderId,
          reservationId: data.reservationId,
          method: "QRIS",
          amount: data.amount,
          gatewayRef: qrisResult.reference,
          rawMeta: {
            customerEmail: data.customerEmail,
            customerPhone: data.customerPhone,
            expiresAt: qrisResult.expiresAt,
          },
        };

        const createdPayment = await this.paymentRepository.create(
          paymentData,
          tx
        );

        return {
          payment: createdPayment,
          qrisResponse: qrisResult,
          shouldEmitInitiated: true,
        };
      }
    );

    payment = transactionResult.payment;
    qrisResponse = transactionResult.qrisResponse;
    shouldEmitInitiated = transactionResult.shouldEmitInitiated;

    if (shouldEmitInitiated) {
      try {
        const initiatedEvent = new PaymentInitiatedEvent(
          payment.id,
          payment.orderId,
          payment.reservationId,
          payment.method,
          Number(payment.amount),
          payment.gatewayRef
        );

        await this.eventBus.publish(PaymentInitiatedEvent.name, initiatedEvent);
      } catch (eventError) {
        logger.error("Failed to emit PaymentInitiatedEvent for QRIS payment", {
          paymentId: payment.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    logger.info("QRIS payment initiated successfully via Xendit", {
      paymentId: payment.id,
      orderId: payment.orderId,
      amount: data.amount,
      gatewayRef: payment.gatewayRef,
    });

    return PaymentMapper.toPaymentInitiationResponseDTO(payment, {
      qrisString: qrisResponse.qrisString,
      expiresAt: qrisResponse.expiresAt,
    });
  }

  // ===============================================
  // GATEWAY PAYMENT VIA XENDIT (ASYNC CONFIRMATION)
  // NOW FORCED TO QRIS ONLY WITH 2% ADMIN FEE
  // ===============================================

  async initiateGatewayPayment(
    data: GatewayPaymentDTO
  ): Promise<PaymentInitiationResponseDTO> {
    let payment: any;
    let gatewayResponse: any;
    let shouldEmitInitiated = false;

    const result = await this.databaseService.transaction(async (tx) => {
      if (
        data.orderId &&
        (await this.hasOrderInvalidForPayment(data.orderId))
      ) {
        throw new ConflictError(
          "Cannot initiate payment for canceled or completed order"
        );
      }

      if (
        data.orderId &&
        (await this.hasSuccessfulPaymentForOrder(data.orderId))
      ) {
        throw new ConflictError("Order already has a successful payment");
      }

      if (
        data.reservationId &&
        (await this.hasSuccessfulPaymentForReservation(data.reservationId))
      ) {
        throw new ConflictError("Reservation already has a successful payment");
      }

      // UPDATED: Calculate admin fee 1% (only for orders, not reservations)
      const baseAmount = data.amount;
      const adminFeeRate = 0.01; // 1%
      const adminFee = data.orderId ? Math.round(baseAmount * adminFeeRate) : 0;
      const totalChargeAmount = baseAmount + adminFee;

      logger.info("Calculating payment amount with 1% admin fee", {
        orderId: data.orderId,
        reservationId: data.reservationId,
        baseAmount,
        adminFeeRate: "1%",
        adminFee,
        totalChargeAmount,
      });

      // Fetch order items untuk Xendit invoice (only if orderId exists)
      let orderItems: any[] = [];
      if (data.orderId) {
        try {
          const order = await this.orderService.getOrderById(data.orderId);
          orderItems = order.orderItems || [];
        } catch (error) {
          logger.warn("Failed to fetch order items for Xendit invoice", {
            orderId: data.orderId,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      const gatewayResult =
        await this.paymentGatewayService.createGatewayPayment({
          amount: totalChargeAmount,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          successUrl: data.successUrl || "",
          failureUrl: data.failureUrl || "",
          items: orderItems,
          adminFee: adminFee,
        });

      const paymentData: CreatePaymentDTO = {
        orderId: data.orderId,
        reservationId: data.reservationId,
        method: "GATEWAY",
        amount: totalChargeAmount,
        gatewayRef: gatewayResult.reference,
        rawMeta: {
          orderAmount: baseAmount,
          adminFee: adminFee,
          adminFeeRate: "1%",
          totalCharged: totalChargeAmount,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          paymentUrl: gatewayResult.paymentUrl,
          expiresAt: gatewayResult.expiresAt,
          itemsCount: orderItems.length,
        },
      };

      const createdPayment = await this.paymentRepository.create(
        paymentData,
        tx
      );

      return {
        payment: createdPayment,
        gatewayResponse: gatewayResult,
        shouldEmitInitiated: true,
      };
    });

    payment = result.payment;
    gatewayResponse = result.gatewayResponse;
    shouldEmitInitiated = result.shouldEmitInitiated;

    if (shouldEmitInitiated) {
      try {
        const initiatedEvent = new PaymentInitiatedEvent(
          payment.id,
          payment.orderId,
          payment.reservationId,
          payment.method,
          Number(payment.amount),
          payment.gatewayRef
        );

        await this.eventBus.publish(PaymentInitiatedEvent.name, initiatedEvent);
      } catch (eventError) {
        logger.error(
          "Failed to emit PaymentInitiatedEvent for gateway payment",
          {
            paymentId: payment.id,
            error:
              eventError instanceof Error
                ? eventError.message
                : String(eventError),
          }
        );
      }
    }

    logger.info(
      "Gateway payment (QRIS only) initiated successfully via Xendit",
      {
        paymentId: payment.id,
        orderId: payment.orderId,
        baseAmount: data.amount,
        adminFee: (payment.rawMeta as any)?.adminFee || 0,
        totalAmount: Number(payment.amount),
        gatewayRef: payment.gatewayRef,
      }
    );

    return PaymentMapper.toPaymentInitiationResponseDTO(payment, {
      paymentUrl: gatewayResponse.paymentUrl,
      expiresAt: gatewayResponse.expiresAt,
    });
  }

  // ===============================================
  // XENDIT CALLBACK HANDLING (ASYNC CONFIRMATION)
  // ===============================================

  async handleXenditCallback(
    callbackData: PaymentCallbackDTO
  ): Promise<PaymentResponseDTO> {
    let payment: any;
    let shouldEmitCompleted = false;
    let shouldEmitFailed = false;

    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        // Find payment by gateway reference
        const existingPayment = await this.paymentRepository.findByGatewayRef(
          callbackData.gatewayRef,
          tx
        );

        if (!existingPayment) {
          throw new NotFoundError("Payment", callbackData.gatewayRef);
        }

        // Normalize Xendit callback data
        const normalizedData = PaymentMapper.normalizeXenditCallback(
          existingPayment.method,
          callbackData.rawData
        );

        // Update payment status
        const updatedPayment = await this.paymentRepository.update(
          existingPayment.id,
          {
            status: normalizedData.status,
            paidAt: normalizedData.paidAt,
            rawMeta: {
              ...((existingPayment.rawMeta as Record<string, any>) ?? {}),
              callbackData: callbackData.rawData,
              processedAt: new Date(),
            },
          },
          tx
        );

        return {
          payment: updatedPayment,
          shouldEmitCompleted: normalizedData.status === "SUCCESS",
          shouldEmitFailed: normalizedData.status === "FAILED",
        };
      }
    );

    payment = transactionResult.payment;
    shouldEmitCompleted = transactionResult.shouldEmitCompleted;
    shouldEmitFailed = transactionResult.shouldEmitFailed;

    if (payment.orderId && shouldEmitCompleted) {
      try {
        await this.orderService.confirmOrderPayment(
          payment.orderId,
          payment.id
        );
        logger.info("Xendit callback processed and order confirmed directly", {
          paymentId: payment.id,
          orderId: payment.orderId,
          gatewayRef: payment.gatewayRef,
        });
      } catch (orderError) {
        logger.error("Failed to confirm order after Xendit callback", {
          paymentId: payment.id,
          orderId: payment.orderId,
          error:
            orderError instanceof Error
              ? orderError.message
              : String(orderError),
        });
      }
    }

    if (payment.orderId && shouldEmitFailed) {
      try {
        await this.orderService.handlePaymentFailure(
          payment.orderId,
          "Payment failed via Xendit callback",
          payment.id
        );
        logger.info(
          "Xendit payment failure processed and order canceled directly",
          {
            paymentId: payment.id,
            orderId: payment.orderId,
            gatewayRef: payment.gatewayRef,
          }
        );
      } catch (orderError) {
        logger.error("Failed to handle order payment failure", {
          paymentId: payment.id,
          orderId: payment.orderId,
          error:
            orderError instanceof Error
              ? orderError.message
              : String(orderError),
        });
      }
    }

    if (shouldEmitCompleted) {
      try {
        const completedEvent = new PaymentCompletedEvent(
          payment.id,
          payment.orderId,
          payment.reservationId,
          payment.method,
          Number(payment.amount),
          payment.gatewayRef,
          payment.paidAt
        );

        await this.eventBus.publish(PaymentCompletedEvent.name, completedEvent);
      } catch (eventError) {
        logger.error(
          "Failed to emit PaymentCompletedEvent from Xendit callback",
          {
            paymentId: payment.id,
            error:
              eventError instanceof Error
                ? eventError.message
                : String(eventError),
          }
        );
      }
    }

    if (shouldEmitFailed) {
      try {
        const failedEvent = new PaymentFailedEvent(
          payment.id,
          payment.orderId,
          payment.reservationId,
          payment.method,
          Number(payment.amount),
          "Payment failed via Xendit callback",
          payment.gatewayRef
        );

        await this.eventBus.publish(PaymentFailedEvent.name, failedEvent);
      } catch (eventError) {
        logger.error("Failed to emit PaymentFailedEvent from Xendit callback", {
          paymentId: payment.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    return PaymentMapper.toPaymentResponseDTO(payment);
  }

  // ===============================================
  // PAYMENT QUERYING
  // ===============================================

  async getPaymentById(paymentId: number): Promise<PaymentResponseDTO> {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) throw new NotFoundError("Payment", paymentId);

    return PaymentMapper.toPaymentResponseDTO(payment);
  }

  async getPaymentsByOrder(orderId: number): Promise<PaymentResponseDTO[]> {
    const payments = await this.paymentRepository.findByOrderId(orderId);
    return PaymentMapper.toPaymentResponseDTOs(payments);
  }

  async getPaymentsWithFilters(
    filters: PaymentSearchFiltersDTO,
    page: number = 1,
    limit: number = 20
  ): Promise<PaymentPaginationDTO<PaymentResponseDTO>> {
    const normalizedFilters = this.normalizePaymentFilters(filters);

    const result = await this.paymentRepository.findWithFilters(
      normalizedFilters,
      page,
      limit
    );
    const payments = PaymentMapper.toPaymentResponseDTOs(result.data);

    return PaymentMapper.createPaginationResponse(
      payments,
      result.total,
      page,
      limit
    );
  }

  // ===============================================
  // PAYMENT VALIDATION HELPERS
  // ===============================================

  async hasOrderInvalidForPayment(orderId: number): Promise<boolean> {
    return await this.paymentRepository.isOrderInvalidForPayment(orderId);
  }

  async hasSuccessfulPaymentForOrder(orderId: number): Promise<boolean> {
    return await this.paymentRepository.hasSuccessfulPaymentForOrder(orderId);
  }

  async hasSuccessfulPaymentForReservation(
    reservationId: number
  ): Promise<boolean> {
    return await this.paymentRepository.hasSuccessfulPaymentForReservation(
      reservationId
    );
  }

  private normalizePaymentFilters(
    filters: PaymentSearchFiltersDTO
  ): PaymentSearchFiltersDTO {
    const parseDate = (
      value?: string,
      endOfDay: boolean = false
    ): Date | undefined => {
      if (!value) return undefined;

      // Kalau sudah ISO lengkap (ada "T"), langsung parse saja
      if (value.includes("T")) {
        const date = new Date(value);
        return isNaN(date.getTime()) ? undefined : date;
      }

      // Kalau cuma format YYYY-MM-DD, tambahkan waktu
      const suffix = endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z";
      const date = new Date(`${value}${suffix}`);
      return isNaN(date.getTime()) ? undefined : date;
    };

    return {
      ...filters,
      dateFrom: parseDate(filters.dateFrom as any, false),
      dateTo: parseDate(filters.dateTo as any, true),
    };
  }
}
