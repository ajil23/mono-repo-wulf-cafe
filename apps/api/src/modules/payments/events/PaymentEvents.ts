import { PaymentMethod } from "../../../../prisma/generated/prisma";

export class PaymentInitiatedEvent {
  static readonly name = "PaymentInitiatedEvent";
  constructor(
    public readonly paymentId: number,
    public readonly orderId: number,
    public readonly reservationId: number | null,
    public readonly method: PaymentMethod,
    public readonly amount: number,
    public readonly gatewayRef: string | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class PaymentCompletedEvent {
  static readonly name = "PaymentCompletedEvent";
  constructor(
    public readonly paymentId: number,
    public readonly orderId: number,
    public readonly reservationId: number | null,
    public readonly method: PaymentMethod,
    public readonly amount: number,
    public readonly gatewayRef: string | null,
    public readonly paidAt: Date,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class PaymentFailedEvent {
  static readonly name = "PaymentFailedEvent";
  constructor(
    public readonly paymentId: number,
    public readonly orderId: number,
    public readonly reservationId: number | null,
    public readonly method: PaymentMethod,
    public readonly amount: number,
    public readonly failureReason: string | null,
    public readonly gatewayRef: string | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class PaymentRefundedEvent {
  static readonly name = "PaymentRefundedEvent";
  constructor(
    public readonly paymentId: number,
    public readonly orderId: number,
    public readonly reservationId: number | null,
    public readonly originalAmount: number,
    public readonly refundAmount: number,
    public readonly refundReason: string,
    public readonly refundedByStaffId: number | null,
    public readonly timestamp: Date = new Date()
  ) {}
}
