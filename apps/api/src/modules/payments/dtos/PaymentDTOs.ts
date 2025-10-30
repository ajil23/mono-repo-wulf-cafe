import {
  PaymentMethod,
  PaymentStatus,
} from "../../../../prisma/generated/prisma";

// ==================== CORE PAYMENT DTOs ====================

export interface CreatePaymentDTO {
  orderId?: number;
  reservationId?: number;
  method: PaymentMethod;
  amount: number;
  gatewayRef?: string;
  rawMeta?: any;
}

export interface PaymentResponseDTO {
  id: number;
  orderId?: number;
  reservationId?: number;
  method: PaymentMethod;
  gatewayRef?: string;
  amount: string;
  status: PaymentStatus;
  paidAt?: Date;
  rawMeta?: any;
  createdAt: Date;
}

export interface UpdatePaymentStatusDTO {
  id: number;
  status: PaymentStatus;
  gatewayRef?: string;
  paidAt?: Date;
  rawMeta?: any;
}

// ==================== PAYMENT METHOD SPECIFIC DTOs ====================

export interface CashPaymentDTO {
  orderId: number;
  reservationId?: number;
  amount: number;
  receivedAmount: number;
  changeAmount: number;
  cashierStaffId?: number;
}

export interface QRISPaymentDTO {
  orderId?: number;
  reservationId?: number;
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
}

export interface GatewayPaymentDTO {
  orderId?: number;
  reservationId?: number;
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
  successUrl?: string;
  failureUrl?: string;
}

// ==================== XENDIT INTEGRATION DTOs ====================

export interface XenditQRISRequest {
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
}

export interface XenditQRISResponse {
  reference: string;
  qrisString: string;
  expiresAt: Date;
  status: string;
}

export interface XenditGatewayRequest {
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
  successUrl: string;
  failureUrl: string;
  // NEW: Support items and admin fee
  items?: Array<{
    menuItemName: string;
    qty: number;
    unitPrice: number;
  }>;
  adminFee?: number;
}

export interface XenditGatewayResponse {
  id: string;
  reference: string;
  paymentUrl: string;
  expiresAt: Date;
  status: string;
}

// ==================== PAYMENT PROCESSING DTOs ====================

export interface PaymentInitiationResponseDTO {
  id: number;
  method: PaymentMethod;
  amount: string;
  status: PaymentStatus;
  qrisString?: string; // For QRIS
  paymentUrl?: string; // For Gateway
  gatewayRef?: string;
  expiresAt?: Date;
}

export interface PaymentCallbackDTO {
  gatewayRef: string;
  status?: string;
  transactionId?: string;
  amount?: number;
  paidAt?: string;
  rawData: any;
}

// ==================== SEARCH AND PAGINATION ====================

export interface PaymentSearchFiltersDTO {
  orderId?: number;
  reservationId?: number;
  method?: PaymentMethod;
  status?: PaymentStatus;
  dateFrom?: Date;
  dateTo?: Date;
  amountMin?: number;
  amountMax?: number;
  gatewayRef?: string;
}

export interface PaymentPaginationDTO<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}
