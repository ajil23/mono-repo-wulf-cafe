import { Decimal } from "../../../../prisma/generated/prisma/runtime/library";
import {
  OrderSource,
  OrderStatus,
  OrderItemStatus,
} from "../../../../prisma/generated/prisma";

// ===============================================
// ORDER CREATION DTOs - Support QR scan dan Reservation workflows
// ===============================================

interface BaseCreateOrderDTO {
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  orderItems: CreateOrderItemDTO[];
  createdByStaffId?: number;
  guestSessionId?: string;
}

export interface CreateOrderFromQRDTO extends BaseCreateOrderDTO {
  source: "QR_SCAN";
  tableIds: number[];
  guestSessionId: string;
  qrCodeString: string;
}

export interface CreateOrderFromReservationDTO extends BaseCreateOrderDTO {
  source: "RESERVATION";
  reservationId: number;
  customerName: string;
  customerPhone: string;
}

export interface CreateWalkInOrderDTO extends BaseCreateOrderDTO {
  source: "WALK_IN";
  tableIds: number[];
}

export type CreateOrderDTO =
  | CreateOrderFromQRDTO
  | CreateOrderFromReservationDTO
  | CreateWalkInOrderDTO;

export interface CreateOrderItemDTO {
  menuItemId: number;
  qty: number;
  note?: string;
}

// ===============================================
// ORDER RESPONSE DTOs - API Output
// ===============================================

export interface OrderResponseDTO {
  id: number;
  source: OrderSource;
  reservationId?: number;
  tableIds?: number[];
  tableLabels?: string[];
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  totalAmount: Decimal;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  orderItems: OrderItemResponseDTO[];
  createdByStaffId?: number;
  printedAt?: Date;
}

export interface OrderItemResponseDTO {
  id: number;
  orderId: number;
  menuItemId: number;
  menuItemName: string; // Include menu item name
  qty: number;
  unitPrice: Decimal;
  totalPrice: Decimal;
  status: OrderItemStatus;
  assignedStaffId?: number;
  note?: string;
  createdAt: Date;
}

export interface CustomerOrderSummaryDTO {
  id: number;
  tableIds?: number[];
  tableLabels?: string[];
  customerName?: string;
  totalAmount: string;
  status: OrderStatus;
  createdAt: Date;
  itemCount: number;
}

// ===============================================
// ORDER MANAGEMENT DTOs
// ===============================================

export interface UpdateOrderStatusDTO {
  orderId: number;
  newStatus: OrderStatus;
  updatedByStaffId: number;
  notes?: string;
  cancelationSource?:
    | "PAYMENT_EXPIRED"
    | "PAYMENT_FAILED"
    | "MANUAL"
    | "SYSTEM"
    | "CUSTOMER";
}

export interface UpdateOrderItemStatusDTO {
  orderItemId: number;
  newStatus: OrderItemStatus;
  assignedStaffId?: number;
  updatedByStaffId: number;
  notes?: string;
}

// ===============================================
// SEARCH & FILTER DTOs
// ===============================================

export interface OrderSearchFiltersDTO {
  status?: OrderStatus;
  source?: OrderSource;
  tableId?: number;
  dateFrom?: Date;
  dateTo?: Date;
  customerName?: string;
  customerPhone?: string;
  minAmount?: number;
  maxAmount?: number;
  createdByStaffId?: number;
}

export interface OrderPaginationDTO<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}
