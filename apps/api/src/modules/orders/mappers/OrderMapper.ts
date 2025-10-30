import {
  OrderResponseDTO,
  OrderItemResponseDTO,
  CustomerOrderSummaryDTO,
  OrderPaginationDTO,
} from "../dtos/OrderDTOs";

export class OrderMapper {
  // ===============================================
  // ORDER ENTITY MAPPERS
  // ===============================================

  /**
   * Convert Order entity to response DTO
   * Hanya map order domain fields, tidak include related entity details
   */
  static toOrderResponseDTO(order: any): OrderResponseDTO {
    const tableIds = order.orderTables?.map((ot: any) => ot.tableId) || [];
    const tableLabels =
      order.orderTables?.map((ot: any) => ot.table?.label).filter(Boolean) ||
      [];
    return {
      id: order.id,
      source: order.source,
      reservationId: order.reservationId || undefined,

      tableIds: tableIds.length > 0 ? tableIds : undefined,
      tableLabels: tableLabels.length > 0 ? tableLabels : undefined,

      customerName: order.customerName || undefined,
      customerPhone: order.customerPhone || undefined,
      notes: order.notes || undefined,
      totalAmount: order.totalAmount,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      orderItems: [], // Will be populated by service layer
      createdByStaffId: order.createdByStaffId || undefined,
      printedAt: order.printedAt || undefined,
    };
  }

  /**
   * Convert multiple Order entities to response DTOs
   */
  static toOrderResponseDTOs(orders: any[]): OrderResponseDTO[] {
    return orders.map((order) => this.toOrderResponseDTO(order));
  }

  // ===============================================
  // ORDER ITEM ENTITY MAPPERS
  // ===============================================

  /**
   * Convert OrderItem entity to response DTO
   * Hanya map order item domain fields
   */
  static toOrderItemResponseDTO(orderItem: any): OrderItemResponseDTO {
    return {
      id: orderItem.id,
      orderId: orderItem.orderId,
      menuItemId: orderItem.menuItemId,
      menuItemName: orderItem.menuItem?.name,
      qty: orderItem.qty,
      unitPrice: orderItem.unitPrice,
      totalPrice: orderItem.totalPrice,
      status: orderItem.status,
      assignedStaffId: orderItem.assignedStaffId || undefined,
      note: orderItem.note || undefined,
      createdAt: orderItem.createdAt,
    };
  }

  /**
   * Convert multiple OrderItem entities to response DTOs
   */
  static toOrderItemResponseDTOs(orderItems: any[]): OrderItemResponseDTO[] {
    return orderItems.map((item) => this.toOrderItemResponseDTO(item));
  }

  // ===============================================
  // CUSTOMER-FACING MAPPERS
  // ===============================================

  /**
   * Convert Order entity to customer summary
   * Focused pada information relevant untuk customers
   */
  static toCustomerOrderSummaryDTO(
    order: any,
    itemCount: number
  ): CustomerOrderSummaryDTO {
    const tableIds = order.orderTables?.map((ot: any) => ot.tableId) || [];
    const tableLabels =
      order.orderTables?.map((ot: any) => ot.table?.label).filter(Boolean) ||
      [];
    return {
      id: order.id,

      tableIds: tableIds.length > 0 ? tableIds : undefined,
      tableLabels: tableLabels.length > 0 ? tableLabels : undefined,

      customerName: order.customerName || undefined,
      totalAmount: order.totalAmount.toString(),
      status: order.status,
      createdAt: order.createdAt,
      itemCount,
    };
  }

  /**
   * Convert multiple orders to customer summaries
   */
  static toCustomerOrderSummaryDTOs(
    ordersWithItemCounts: Array<{ order: any; itemCount: number }>
  ): CustomerOrderSummaryDTO[] {
    return ordersWithItemCounts.map(({ order, itemCount }) =>
      this.toCustomerOrderSummaryDTO(order, itemCount)
    );
  }

  // ===============================================
  // PAGINATION MAPPERS - Standardized Format
  // ===============================================

  /**
   * Create pagination response untuk order lists
   * Standardized pagination format across order endpoints
   */
  static createPaginationResponse<T>(
    data: T[],
    total: number,
    page: number,
    limit: number
  ): OrderPaginationDTO<T> {
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  // ===============================================
  // UTILITY MAPPERS - Data Transformation Helpers
  // ===============================================

  /**
   * Calculate order totals dari order items
   * Helper untuk order creation dan validation
   */
  static calculateOrderTotal(
    orderItems: Array<{
      qty: number;
      unitPrice: number;
    }>
  ): number {
    return orderItems.reduce((total, item) => {
      return total + item.qty * item.unitPrice;
    }, 0);
  }

  /**
   * Format order number untuk customer reference
   * Consistent order number formatting across system
   */
  static formatOrderNumber(orderId: number, createdAt: Date): string {
    const dateStr = createdAt.toISOString().slice(0, 10).replace(/-/g, "");
    return `ORD-${dateStr}-${orderId.toString().padStart(4, "0")}`;
  }

  /**
   * Extract order summary data untuk logging dan events
   * Minimal order information untuk event emission
   */
  static toOrderSummaryForEvents(order: any): {
    orderId: number;
    source: string;
    tableIds?: number[];
    tableLabels?: string[];
    reservationId?: number;
    totalAmount: number;
    status: string;
    itemCount: number;
  } {
    const tableIds = order.orderTables?.map((ot: any) => ot.tableId) || [];
    const tableLabels =
      order.orderTables?.map((ot: any) => ot.table?.label).filter(Boolean) ||
      [];
    return {
      orderId: order.id,
      source: order.source,

      tableIds: tableIds.length > 0 ? tableIds : undefined,
      tableLabels: tableLabels.length > 0 ? tableLabels : undefined,

      reservationId: order.reservationId || undefined,
      totalAmount: Number(order.totalAmount),
      status: order.status,
      itemCount: order.orderItems?.length || 0,
    };
  }

  /**
   * Extract order item summary untuk inventory integration
   * Minimal order item information untuk stock deduction
   */
  static toOrderItemSummaryForInventory(orderItems: any[]): Array<{
    orderItemId: number;
    menuItemId: number;
    quantity: number;
  }> {
    return orderItems.map((item) => ({
      orderItemId: item.id,
      menuItemId: item.menuItemId,
      quantity: item.qty,
    }));
  }

  // ===============================================
  // VALIDATION HELPERS - Data Consistency Checks
  // ===============================================

  /**
   * Validate order data consistency
   * Basic validation untuk order entity integrity
   */
  static validateOrderData(order: any): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (
      !order.source ||
      !["QR_SCAN", "RESERVATION", "WALK_IN"].includes(order.source)
    ) {
      errors.push("Invalid order source");
    }

    if (order.source === "RESERVATION" && !order.reservationId) {
      errors.push("Reservation ID required for reservation orders");
    }

    if (!order.totalAmount || order.totalAmount <= 0) {
      errors.push("Invalid total amount");
    }

    if (
      !order.status ||
      ![
        "PENDING",
        "PENDING_ARRIVAL",
        "PREPARING",
        "READY",
        "SERVED",
        "CANCELED",
      ].includes(order.status)
    ) {
      errors.push("Invalid order status");
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate order item data consistency
   * Basic validation untuk order item entity integrity
   */
  static validateOrderItemData(orderItem: any): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!orderItem.menuItemId || orderItem.menuItemId <= 0) {
      errors.push("Invalid menu item ID");
    }

    if (!orderItem.qty || orderItem.qty <= 0) {
      errors.push("Invalid quantity");
    }

    if (!orderItem.unitPrice || orderItem.unitPrice <= 0) {
      errors.push("Invalid unit price");
    }

    if (!orderItem.totalPrice || orderItem.totalPrice <= 0) {
      errors.push("Invalid total price");
    }

    const expectedTotal = orderItem.qty * orderItem.unitPrice;
    if (Math.abs(orderItem.totalPrice - expectedTotal) > 0.01) {
      errors.push("Total price calculation mismatch");
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}
