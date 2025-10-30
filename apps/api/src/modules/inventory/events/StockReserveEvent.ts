export class StockReservedEvent {
  static readonly name = "StockReservedEvent";
  constructor(
    public readonly orderId: number,
    public readonly reservations: Array<{
      transactionId: number;
      ingredientId: number;
      ingredientName: string;
      quantity: number;
    }>,
    public readonly expiresAt: Date,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class StockReserveFailedEvent {
  static readonly name = "StockReserveFailedEvent";
  constructor(
    public readonly orderId: number,
    public readonly reason: string,
    public readonly insufficientIngredients: Array<{
      ingredientId: number;
      ingredientName: string;
      required: number;
      available: number;
    }>,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class StockReserveConvertedEvent {
  static readonly name = "StockReserveConvertedEvent";
  constructor(
    public readonly orderId: number,
    public readonly convertedReservations: Array<{
      reserveTransactionId: number;
      deductTransactionId: number;
      ingredientId: number;
      ingredientName: string;
      quantity: number;
    }>,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class StockReserveReleasedEvent {
  static readonly name = "StockReserveReleasedEvent";
  constructor(
    public readonly orderId: number,
    public readonly reason:
      | "PAYMENT_FAILED"
      | "PAYMENT_EXPIRED"
      | "ORDER_CANCELED",
    public readonly releasedReservations: Array<{
      transactionId: number;
      ingredientId: number;
      ingredientName: string;
      quantity: number;
    }>,
    public readonly timestamp: Date = new Date()
  ) {}
}
