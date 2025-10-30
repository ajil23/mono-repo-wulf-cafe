export class ReservationCreatedEvent {
  static readonly name = "ReservationCreatedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly personCount: number,
    public readonly dateFrom: Date,
    public readonly dateTo: Date,
    public readonly assignedTableIds: number[],
    public readonly customerPhone?: string,
    public readonly customerEmail?: string,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationConfirmedEvent {
  static readonly name = "ReservationConfirmedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly personCount: number,
    public readonly dateFrom: Date,
    public readonly confirmedByStaffId?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationArrivedEvent {
  static readonly name = "ReservationArrivedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly arrivedAt: Date,
    public readonly confirmedByStaffId: number,
    public readonly actualPersonCount?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationCanceledEvent {
  static readonly name = "ReservationCanceledEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly cancelationReason: string,
    public readonly canceledByStaffId?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationModifiedEvent {
  static readonly name = "ReservationModifiedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly modifications: {
      dateFrom?: Date;
      dateTo?: Date;
      personCount?: number;
      tableIds?: number[];
    },
    public readonly modifiedByStaffId?: number,
    public readonly reason?: string,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationExpiredEvent {
  static readonly name = "ReservationExpiredEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly expiredAt: Date,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationTableAssignedEvent {
  static readonly name = "ReservationTableAssignedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly customerName: string,
    public readonly tableIds: number[],
    public readonly dateFrom: Date,
    public readonly assignedByStaffId?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class ReservationTableReleasedEvent {
  static readonly name = "ReservationTableReleasedEvent";
  constructor(
    public readonly reservationId: number,
    public readonly tableIds: number[],
    public readonly reason: "CANCELED" | "EXPIRED" | "COMPLETED",
    public readonly timestamp: Date = new Date()
  ) {}
}
