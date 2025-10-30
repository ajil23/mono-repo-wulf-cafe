import {
  PaymentResponseDTO,
  PaymentInitiationResponseDTO,
  PaymentPaginationDTO,
} from "../dtos/PaymentDTOs";
import { PaymentMethod } from "../../../../prisma/generated/prisma";

export class PaymentMapper {
  /**
   * Convert Payment entity to response DTO
   */
  static toPaymentResponseDTO(payment: any): PaymentResponseDTO {
    return {
      id: payment.id,
      orderId: payment.orderId || undefined,
      reservationId: payment.reservationId || undefined,
      method: payment.method,
      gatewayRef: payment.gatewayRef || undefined,
      amount: payment.amount.toString(),
      status: payment.status,
      paidAt: payment.paidAt || undefined,
      rawMeta: payment.rawMeta || undefined,
      createdAt: payment.createdAt,
    };
  }

  /**
   * Convert multiple Payment entities to response DTOs
   */
  static toPaymentResponseDTOs(payments: any[]): PaymentResponseDTO[] {
    return payments.map((payment) => this.toPaymentResponseDTO(payment));
  }

  /**
   * Convert Payment entity to initiation response DTO
   */
  static toPaymentInitiationResponseDTO(
    payment: any,
    additionalData?: {
      qrisString?: string;
      paymentUrl?: string;
      expiresAt?: Date;
    }
  ): PaymentInitiationResponseDTO {
    return {
      id: payment.id,
      method: payment.method,
      amount: payment.amount.toString(),
      status: payment.status,
      qrisString: additionalData?.qrisString,
      paymentUrl: additionalData?.paymentUrl,
      gatewayRef: payment.gatewayRef || undefined,
      expiresAt: additionalData?.expiresAt,
    };
  }

  /**
   * Create pagination response for payments
   */
  static createPaginationResponse<T>(
    data: T[],
    total: number,
    page: number,
    limit: number
  ): PaymentPaginationDTO<T> {
    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1,
    };
  }

  /**
   * Normalize Xendit callback data to standardized format
   */
  static normalizeXenditCallback(
    method: PaymentMethod,
    rawCallbackData: any
  ): {
    gatewayRef: string;
    status: "SUCCESS" | "FAILED" | "PENDING";
    transactionId: string;
    amount: number;
    paidAt?: Date;
  } {
    switch (method) {
      case "QRIS":
        return this.normalizeXenditQRISCallback(rawCallbackData);
      case "GATEWAY":
        return this.normalizeXenditGatewayCallback(rawCallbackData);
      default:
        throw new Error(
          `Unsupported payment method for Xendit callback: ${method}`
        );
    }
  }

  /**
   * Normalize Xendit QRIS callback data
   */
  private static normalizeXenditQRISCallback(callbackData: any): {
    gatewayRef: string;
    status: "SUCCESS" | "FAILED" | "PENDING";
    transactionId: string;
    amount: number;
    paidAt?: Date;
  } {
    // Xendit QRIS callback structure
    return {
      gatewayRef: callbackData.external_id,
      status: this.mapXenditQRISStatus(callbackData.status),
      transactionId: callbackData.id,
      amount: parseFloat(callbackData.amount),
      paidAt: callbackData.created ? new Date(callbackData.created) : undefined,
    };
  }

  /**
   * Normalize Xendit Gateway (Invoice) callback data
   */
  private static normalizeXenditGatewayCallback(callbackData: any): {
    gatewayRef: string;
    status: "SUCCESS" | "FAILED" | "PENDING";
    transactionId: string;
    amount: number;
    paidAt?: Date;
  } {
    // Xendit Invoice callback structure
    return {
      gatewayRef: callbackData.external_id,
      status: this.mapXenditGatewayStatus(callbackData.status),
      transactionId: callbackData.id,
      amount: parseFloat(callbackData.amount),
      paidAt: callbackData.paid_at ? new Date(callbackData.paid_at) : undefined,
    };
  }

  /**
   * Map Xendit QRIS status to our PaymentStatus
   */
  private static mapXenditQRISStatus(
    xenditStatus: string
  ): "SUCCESS" | "FAILED" | "PENDING" {
    switch (xenditStatus?.toLowerCase()) {
      case "completed":
      case "paid":
        return "SUCCESS";
      case "expired":
      case "failed":
        return "FAILED";
      case "active":
      case "pending":
      default:
        return "PENDING";
    }
  }

  /**
   * Map Xendit Gateway (Invoice) status to our PaymentStatus
   */
  private static mapXenditGatewayStatus(
    xenditStatus: string
  ): "SUCCESS" | "FAILED" | "PENDING" {
    switch (xenditStatus?.toLowerCase()) {
      case "paid":
      case "settled":
        return "SUCCESS";
      case "expired":
      case "failed":
        return "FAILED";
      case "pending":
      default:
        return "PENDING";
    }
  }
}
