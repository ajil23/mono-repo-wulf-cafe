import { OrderStatus, TableStatus } from "../../../../prisma/generated/prisma";

export interface CreateTableDTO {
  label: string;
  seats?: number;
  status?: TableStatus;
}

export interface CafeTableResponseDTO {
  id: number;
  label: string;
  seats: number;
  status?: TableStatus;
  qrcode?: QRCodeResponseDTO;
  createdAt: Date;
  updatedAt: Date;

  // FIXED: Changed from singular to array (max 4)
  activeGuestSessions?: Array<{
    id: string;
    deviceId: string;
    createdAt: Date;
    expiresAt?: Date;
  }>;

  reservation?: {
    id: number;
    reservationId: number;
    reservation?: {
      id: number;
      customerName: string;
      status: string;
      startTime: Date;
      endTime: Date;
    };
  }[];

  activeOrder?: {
    id: number;
    totalAmount: number;
    status: string;
    source: string;
    createdAt: Date;
    itemsCount?: number;
    tableIds?: number[];
  };

  recentOrders?: {
    id: number;
    totalAmount: number;
    status: string;
    createdAt: Date;
  }[];
}

export interface CreateQRCodeDTO {
  code: string;
  tableId?: number;
}

export interface AssignQRCodeDTO {
  qrCodeId: number;
  tableId: number;
}

// DTO untuk batch assign multiple QR codes
export interface BatchAssignQRCodeDTO {
  assignments: {
    qrCodeId: number;
    tableId: number;
  }[];
}

export interface QRCodeResponseDTO {
  id: number;
  code: string;
  tableId?: number;
  createdAt: Date;
  imageUrl?: string;
}

// DTO untuk scanning workflow - phase 1
export interface QRCodeScanResponseDTO {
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

// DTO untuk generate QR code dengan image - akan digunakan saat create table dengan QR
export interface QRCodeWithImageDTO extends QRCodeResponseDTO {
  imageUrl: string;
}
