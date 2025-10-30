import {
  CafeTableResponseDTO,
  QRCodeResponseDTO,
  QRCodeWithImageDTO,
  QRCodeScanResponseDTO,
} from "../dtos/TableDTOs";
import { TableStatus } from "../../../../prisma/generated/prisma";

export class TableMapper {
  /**
   * Convert QRCode entity to response DTO
   */
  static toQRCodeResponseDTO(qrcode: any): QRCodeResponseDTO {
    return {
      id: qrcode.id,
      code: qrcode.code,
      tableId: qrcode.tableId || undefined,
      createdAt: qrcode.createdAt,
      imageUrl: qrcode.imageUrl || undefined,
    };
  }

  /**
   * Convert QRCode entity to QRCodeWithImageDTO
   */
  static toQRCodeWithImageDTO(
    qrcode: any,
    imageUrl: string
  ): QRCodeWithImageDTO {
    return {
      ...this.toQRCodeResponseDTO(qrcode),
      imageUrl,
    };
  }

  /**
   * Convert CafeTable entity to response DTO
   * UPDATED: Support multiple guest sessions (max 4)
   */
  static toCafeTableResponseDTO(table: any): CafeTableResponseDTO {
    const dineInOrders =
      table.orderTables?.map((ot: any) => ot.order).filter(Boolean) || [];

    const reservationOrders =
      table.reservation?.flatMap((rt: any) => rt.reservation?.order ?? []) ??
      [];

    // Combine all orders
    const allOrders = [...dineInOrders, ...reservationOrders];

    // Find active order
    const activeOrder =
      allOrders.find(
        (o: any) =>
          o.status !== "COMPLETED" &&
          o.status !== "CANCELED" &&
          o.status !== "FAILED"
      ) || null;

    // CHANGED: Support multiple active guest sessions (was single object)
    const activeGuestSessions = table.guestSession || [];

    return {
      id: table.id,
      label: table.label,
      seats: table.seats,
      status: table.status || undefined,
      qrcode: table.qrcode ? this.toQRCodeResponseDTO(table.qrcode) : undefined,
      createdAt: table.createdAt,
      updatedAt: table.updatedAt,

      // NEW: Return array of sessions (max 4)
      activeGuestSessions: activeGuestSessions.map((session: any) => ({
        id: session.id,
        deviceId: session.deviceId,
        createdAt: session.lockedAt,
        expiresAt: session.expiresAt || undefined,
      })),

      reservation: table.reservation?.map((r: any) => ({
        id: r.id,
        reservationId: r.reservationId,
        reservation: r.reservation
          ? {
              id: r.reservation.id,
              customerName: r.reservation.customerName,
              status: r.reservation.status,
              startTime: r.reservation.startTime,
              endTime: r.reservation.endTime,
            }
          : undefined,
      })),

      activeOrder: activeOrder
        ? {
            id: activeOrder.id,
            totalAmount: Number(activeOrder.totalAmount),
            status: activeOrder.status,
            source: activeOrder.source,
            createdAt: activeOrder.createdAt,
            itemsCount: Array.isArray(activeOrder?.orderItems)
              ? activeOrder.orderItems.length
              : 0,

            tableIds:
              table.orderTables
                ?.filter((ot: any) => ot.orderId === activeOrder.id)
                .map((ot: any) => ot.tableId) || [],
          }
        : undefined,

      recentOrders: allOrders.map((o: any) => ({
        id: o.id,
        totalAmount: Number(o.totalAmount),
        status: o.status,
        createdAt: o.createdAt,
        itemsCount: Array.isArray(o.orderItems) ? o.orderItems.length : 0,
      })),
    };
  }

  /**
   * Convert QRCode with table info for scan response
   */
  static toQRCodeScanResponseDTO(qrCode: any): QRCodeScanResponseDTO {
    const table = (qrCode as any).table;

    // Check if table has active order
    const hasActiveOrder = table.orderTables && table.orderTables.length > 0;

    // If table available but has active order, set status to OCCUPIED
    let tableStatus = table.status;
    if (!tableStatus || tableStatus === "AVAILABLE") {
      tableStatus = hasActiveOrder ? "OCCUPIED" : "AVAILABLE";
    }

    return {
      id: qrCode.id,
      code: qrCode.code,
      tableId: qrCode.tableId,
      createdAt: qrCode.createdAt,
      table: {
        id: table.id,
        label: table.label,
        seats: table.seats,
        status: tableStatus as TableStatus,
      },
    };
  }

  /**
   * Convert multiple QRCode entities to response DTOs
   */
  static toQRCodeResponseDTOs(qrcodes: any[]): QRCodeResponseDTO[] {
    return qrcodes.map((qr) => this.toQRCodeResponseDTO(qr));
  }

  /**
   * Convert multiple CafeTable entities to response DTOs
   */
  static toCafeTableResponseDTOs(tables: any[]): CafeTableResponseDTO[] {
    return tables.map((table) => this.toCafeTableResponseDTO(table));
  }

  /**
   * Convert QRCode with table relation for management view
   */
  static toQRCodeWithTableDTO(qr: any) {
    return {
      ...this.toQRCodeResponseDTO(qr),
      table: qr.table
        ? {
            id: qr.table.id,
            label: qr.table.label,
            seats: qr.table.seats,
            status: qr.table.status,
          }
        : undefined,
    };
  }
}
