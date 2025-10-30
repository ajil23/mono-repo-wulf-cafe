import { OrderStatus, TableStatus } from "../enums";

// ================================
// QR Code Types
// ================================

export interface QRCodeResponse {
  id: number;
  code: string;
  tableId?: number;
  createdAt: string;
  imageUrl?: string;
}

export interface QRCodeWithImageDTO extends QRCodeResponse {
  imageUrl: string;
}

export interface QRCodeScanResponse extends QRCodeResponse {
  id: number;
  code: string;
  tableId: number;
  createdAt: string;
  table?: {
    id: number;
    label: string;
    seats: number;
    status: TableStatus;
  };
  sessionId?: string;
  canProceed?: boolean;
  activeOrder?: {
    id: number;
    status: OrderStatus;
    totalAmount: number;
  } | null;
}

// ================================
// Guest Session Type
// ================================

export interface ActiveGuestSession {
  id: string;
  deviceId: string;
  createdAt: string;
  expiresAt?: string;
}

// ================================
// Table Types
// ================================

export interface CafeTable {
  id: number;
  label: string;
  seats: number;
  status?: TableStatus;
  qrcode?: QRCodeResponse;
  createdAt: string;
  updatedAt: string;

  // CHANGED: Now array (was single object)
  // Supports max 4 concurrent guest sessions per table
  activeGuestSessions?: ActiveGuestSession[];

  reservation?: {
    id: number;
    reservationId: number;
    reservation?: {
      id: number;
      customerName: string;
      status: string;
      startTime: string;
      endTime: string;
    };
  }[];

  activeOrder?: {
    id: number;
    totalAmount: number;
    status: string;
    source: string;
    createdAt: string;
    itemsCount?: number;
    tableIds?: number[];
  };

  recentOrders?: {
    id: number;
    totalAmount: number;
    status: string;
    createdAt: string;
    itemsCount?: number;
  }[];
}

export interface TableListResponse {
  data: CafeTable[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ================================
// Table CRUD DTOs
// ================================

export interface CreateTableDTO {
  label: string;
  seats?: number;
  status?: TableStatus;
}

export interface UpdateTableDTO {
  label?: string;
  seats?: number;
  status?: TableStatus;
}

// ================================
// QR Code Management DTOs
// ================================

export interface AssignQRCodeDTO {
  qrCodeId: number;
  tableId: number;
}

export interface BatchAssignQRCodeDTO {
  assignments: {
    qrCodeId: number;
    tableId: number;
  }[];
}

export interface QRCodeListResponse {
  data: QRCodeResponse[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// ================================
// Table Operations Response
// ================================

export interface CleanupTableResponse {
  message: string;
  data: CafeTable;
}

export interface BatchCleanupResponse {
  message: string;
  updated: number;
  tables: CafeTable[];
}

// ================================
// Guest Session (Placeholder)
// ================================

export interface GuestSession {
  id: string;
  tableId: number;
  tableNumber: string;
  customerName?: string;
  startTime: string;
  duration: string;
  totalSpent: number;
  status: "active" | "completed";
  orderCount: number;
}
