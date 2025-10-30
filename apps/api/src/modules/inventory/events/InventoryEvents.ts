export class StockTransactionCreatedEvent {
  static readonly name = "StockTransactionCreatedEvent";
  constructor(
    public readonly transactionId: number,
    public readonly ingredientId: number,
    public readonly ingredientName: string,
    public readonly change: number,
    public readonly newStock: number,
    public readonly reason: string | null,
    public readonly refOrderItemIds: number[] | null,
    public readonly createdBy: number | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class LowStockDetectedEvent {
  static readonly name = "LowStockDetectedEvent";
  constructor(
    public readonly ingredientId: number,
    public readonly ingredientName: string,
    public readonly currentStock: number,
    public readonly alertThreshold: number,
    public readonly unit: string,
    public readonly severity: "WARNING" | "CRITICAL",
    public readonly timestamp: Date = new Date()
  ) {}
}
