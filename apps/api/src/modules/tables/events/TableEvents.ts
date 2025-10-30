import { TableStatus } from "../../../../prisma/generated/prisma";

export class TableStatusChangedEvent {
  static readonly name = "TableStatusChangedEvent";
  constructor(
    public readonly tableId: number,
    public readonly label: string,
    public readonly previousStatus: string | null,
    public readonly newStatus: string,
    public readonly changedBy?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class TablesBatchStatusUpdatedEvent {
  static readonly name = "TablesBatchStatusUpdatedEvent";
  constructor(
    public readonly tableIds: number[],
    public readonly newStatus: string,
    public readonly updatedCount: number,
    public readonly changedBy?: number,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class QRCodeScannedEvent {
  static readonly name = "QRCodeScannedEvent";
  constructor(
    public readonly tableId: number,
    public readonly tableLabel: string,
    public readonly qrCode: string,
    public readonly hasActiveOrders: boolean,
    public readonly customerIp?: string,
    public readonly timestamp: Date = new Date()
  ) {}
}

export class TablesCleanupCompletedEvent {
  static readonly name = "TablesCleanupCompletedEvent";
  constructor(
    public readonly tableIds: number[],
    public readonly cleanedByStaffId: number,
    public readonly timestamp: Date = new Date()
  ) {}
}
