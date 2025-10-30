import { OrderItemStatus, OrderSource, OrderStatus } from "../enums";

// ================================
// ORDER ITEM
// ================================

export interface OrderItem {
  id: number;
  orderId: number;
  menuItemId: number;
  menuItemName: string;
  qty: number;
  unitPrice: number;
  totalPrice: number;
  status: OrderItemStatus;
  assignedStaffId?: number;
  note?: string;
  createdAt: string;
}

// ================================
// ORDER RESPONSE
// ================================

export interface Order {
  id: number;
  source: OrderSource;
  reservationId?: number;
  tableIds?: number[];
  tableLabels?: string[];
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  orderItems: OrderItem[];
  createdByStaffId?: number;
  printedAt?: string;
  // NEW: For multi-device tracking
  guestSessionId?: string | null;
}

// ================================
// PAGINATED RESPONSE
// ================================

export interface GetOrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ================================
// ORDER CREATION
// ================================

export interface CreateOrderItem {
  menuItemId: number;
  qty: number;
  note?: string;
}

export interface CreateOrderFromQR {
  source: "QR_SCAN";
  tableIds: number[];
  guestSessionId: string;
  qrCodeString: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  orderItems: CreateOrderItem[];
}

export interface CreateOrderFromReservation {
  source: "RESERVATION";
  reservationId: number;
  customerName: string;
  customerPhone: string;
  notes?: string;
  orderItems: CreateOrderItem[];
}

export interface CreateWalkInOrder {
  source: "WALK_IN";
  tableIds: number[];
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  orderItems: CreateOrderItem[];
}

// ================================
// CUSTOMER SUMMARY
// ================================

export interface CustomerOrderSummary {
  id: number;
  tableIds?: number[];
  tableLabels?: string[];
  customerName?: string;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  itemCount: number;
}

// ================================
// API RESPONSES
// ================================

export interface CreateOrderResponse {
  order: Order;
  paymentAmount: number;
  paymentReference: string;
  status: OrderStatus;
}

// ================================
// SOCKET EVENT PAYLOADS (NEW)
// ================================

export interface OrderStatusChangedPayload {
  orderId: number;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  tableIds: number[] | null;
  source: OrderSource;
  changedByStaffId: number | null;
  timestamp: string;
  // NEW: For filtering by session
  guestSessionId?: string | null;
}

export interface OrderCanceledPayload {
  orderId: number;
  tableIds: number[] | null;
  source: OrderSource;
  cancelationReason: string | null;
  canceledByStaffId: number | null;
  cancelationSource:
    | "PAYMENT_EXPIRED"
    | "PAYMENT_FAILED"
    | "MANUAL"
    | "SYSTEM"
    | "CUSTOMER";
  timestamp: string;
  // NEW: For filtering by session
  guestSessionId?: string | null;
}
