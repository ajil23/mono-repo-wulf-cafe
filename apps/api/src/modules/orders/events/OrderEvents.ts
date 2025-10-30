export class OrderCreatedEvent {
  static readonly name = "OrderCreatedEvent";
  constructor(
    public readonly orderId: number,
    public readonly source: "QR_SCAN" | "RESERVATION" | "WALK_IN",
    public readonly tableIds: number[] | null,
    public readonly reservationId: number | null,
    public readonly totalAmount: number,
    public readonly itemCount: number,
    public readonly createdByStaffId: number | null,
    // Enhanced data for kitchen module
    public readonly orderItems: Array<{
      orderItemId: number;
      menuItemId: number;
      menuItemName: string;
      qty: number;
      notes?: string;
      estimatedMinutes?: number;
      ingredients: Array<{
        ingredientId: number;
        ingredientName: string;
        qty: number;
        unit: string;
      }>;
    }>,
    public readonly tableLabels?: string[],
    public readonly customerName?: string,
    public readonly notes?: string,
    public readonly timestamp: Date = new Date(),
    // NEW: For multi-device support
    public readonly guestSessionId?: string | null
  ) {}
}

export class OrderStatusChangedEvent {
  static readonly name = "OrderStatusChangedEvent";
  constructor(
    public readonly orderId: number,
    public readonly previousStatus: string,
    public readonly newStatus: string,
    public readonly tableIds: number[] | null,
    public readonly source: "QR_SCAN" | "RESERVATION" | "WALK_IN",
    public readonly changedByStaffId: number | null,
    public readonly timestamp: Date = new Date(),
    // NEW: For multi-device support
    public readonly guestSessionId?: string | null
  ) {}
}

export class OrderCanceledEvent {
  static readonly name = "OrderCanceledEvent";
  constructor(
    public readonly orderId: number,
    public readonly tableIds: number[] | null,
    public readonly source: "QR_SCAN" | "RESERVATION" | "WALK_IN",
    public readonly cancelationReason: string | null,
    public readonly canceledByStaffId: number | null,
    public readonly cancelationSource:
      | "PAYMENT_EXPIRED"
      | "PAYMENT_FAILED"
      | "MANUAL"
      | "SYSTEM"
      | "CUSTOMER" = "SYSTEM",
    public readonly timestamp: Date = new Date(),
    // NEW: For multi-device support
    public readonly guestSessionId?: string | null
  ) {}
}
