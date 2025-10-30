import { apiClient } from "./client";
import type {
  GatewayPayment,
  Payment,
  PaymentInitiationResponse,
  QRISPayment,
  PaymentSearchParams,
  PaymentPagination,
  CashPayment,
} from "@wulfcafe/shared";

export const paymentApi = {
  /**
   * Process cash payment (immediate confirmation)
   * POST /api/payment/cash
   */
  async processCashPayment(data: CashPayment): Promise<Payment> {
    const response = await apiClient.post<Payment>("/payment/cash", data);
    return response.data;
  },

  /**
   * Initiate QRIS payment
   * POST /api/payment/qris
   */
  async initiateQRISPayment(
    data: QRISPayment
  ): Promise<PaymentInitiationResponse> {
    const response = await apiClient.post<PaymentInitiationResponse>(
      "/payment/qris",
      data
    );

    return response.data;
  },

  /**
   * Initiate Gateway payment (Credit/Debit Card)
   * POST /api/payment/gateway
   */
  async initiateGatewayPayment(
    data: GatewayPayment
  ): Promise<PaymentInitiationResponse> {
    const response = await apiClient.post<PaymentInitiationResponse>(
      "/payment/gateway",
      data
    );

    return response.data;
  },

  /**
   * Get payment by ID
   * GET /api/payment/:id
   */
  async getPaymentById(paymentId: number): Promise<Payment> {
    const response = await apiClient.get<Payment>(`/payment/${paymentId}`, {
      useCache: false,
    });

    return response.data;
  },

  /**
   * Get payments by order
   * GET /api/payment/order/:orderId
   */
  async getPaymentsByOrder(orderId: number): Promise<Payment[]> {
    const response = await apiClient.get<Payment[]>(
      `/payment/order/${orderId}`,
      { useCache: false }
    );

    return response.data;
  },

  /**
   * Get payments with filters (ADMIN & CASHIER only)
   * GET /api/payment
   */
  async getPaymentsWithFilters(
    params: PaymentSearchParams & { page?: number; limit?: number }
  ): Promise<PaymentPagination<Payment>> {
    const response = await apiClient.get<PaymentPagination<Payment>>(
      "/payment",
      {
        params,
        useCache: false,
      }
    );

    return response.data;
  },
};

export default paymentApi;
