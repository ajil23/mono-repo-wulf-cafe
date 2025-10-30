import { PaymentMethod, PaymentStatus } from "../enums";

// ================================
// Payment Core Types
// ================================

export interface Payment {
  id: number;
  orderId?: number;
  reservationId?: number;
  method: PaymentMethod;
  gatewayRef?: string;
  amount: number;
  status: PaymentStatus;
  paidAt?: string;
  rawMeta?: any;
  createdAt: string;
}

// ================================
// Payment Creation & Update
// ================================

export interface CreatePayment {
  orderId?: number;
  reservationId?: number;
  method: PaymentMethod;
  amount: number;
  gatewayRef?: string;
  rawMeta?: any;
}

export interface UpdatePaymentStatus {
  id: number;
  status: PaymentStatus;
  gatewayRef?: string;
  paidAt?: string;
  rawMeta?: any;
}

// ================================
// Payment Variants
// ================================

export interface CashPayment {
  orderId: number;
  reservationId?: number;
  amount: number;
  receivedAmount: number;
  changeAmount: number;
  cashierStaffId?: number;
}

export interface QRISPayment {
  orderId?: number;
  reservationId?: number;
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
}

export interface GatewayPayment {
  orderId?: number;
  reservationId?: number;
  amount: number;
  customerEmail?: string;
  customerPhone?: string;
  successUrl?: string;
  failureUrl?: string;
}

// ================================
// Third-Party Integration (Xendit)
// ================================

export interface XenditQRIS {
  reference: string;
  qrisString: string;
  expiresAt: string;
  status: string;
}

export interface XenditGateway {
  id: string;
  reference: string;
  paymentUrl: string;
  expiresAt: string;
  status: string;
}

// ================================
// Payment Processing & Callback
// ================================

export interface PaymentInitiationResponse {
  id: number;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  qrisString?: string;
  paymentUrl?: string;
  gatewayRef?: string;
  expiresAt?: string;
}

export interface PaymentCallback {
  gatewayRef: string;
  status?: string;
  transactionId?: string;
  amount?: number;
  paidAt?: string;
  rawData: any;
}

// ================================
// Search & Pagination
// ================================

export interface PaymentSearchParams {
  orderId?: number;
  reservationId?: number;
  method?: PaymentMethod;
  status?: PaymentStatus;
  dateFrom?: string;
  dateTo?: string;
  amountMin?: number;
  amountMax?: number;
  gatewayRef?: string;
}

export interface PaymentPagination<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}
