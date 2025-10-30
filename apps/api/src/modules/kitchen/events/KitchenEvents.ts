export class KitchenTicketCreatedEvent {
  static readonly name = "KitchenTicketCreatedEvent";

  constructor(
    public readonly ticketId: string,
    public readonly orderId: number,
    public readonly tableIds: number[] | null,
    public readonly tableLabels: string[],
    public readonly itemCount: number,
    public readonly estimatedMinutes: number | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class OrderItemMarkedReadyEvent {
  static readonly name = "OrderItemMarkedReadyEvent";

  constructor(
    public readonly orderItemId: number,
    public readonly orderId: number,
    public readonly menuItemName: string,
    public readonly completedByStaffId: number | null,
    public readonly actualMinutes: number | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class OrderReadyForServingEvent {
  static readonly name = "OrderReadyForServingEvent";

  constructor(
    public readonly orderId: number,
    public readonly tableIds: number[] | null,
    public readonly reservationId: number | null,
    public readonly tableLabels: string[],
    public readonly ticketId: string,
    public readonly totalPrepTime: number | null,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class OrderAutoServedEvent {
  static readonly name = "OrderAutoServedEvent";

  constructor(
    public readonly orderId: number,
    public readonly tableIds: number[] | null,
    public readonly reservationId: number | null,
    public readonly autoServedAt: Date,
    public readonly delayMinutes: number,
    public readonly timestamp: Date = new Date()
  ) {}
}
