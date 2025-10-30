import { apiClient } from "./client";
import type {
  CreateOrderFromQR,
  CreateOrderFromReservation,
  CreateOrderResponse,
  CreateWalkInOrder,
  GetOrdersResponse,
  Order,
} from "@wulfcafe/shared";

export const orderApi = {
  /**
   * Create pending order from QR scan
   * POST /api/order/qr
   */
  async createPendingOrderFromQR(
    data: CreateOrderFromQR
  ): Promise<CreateOrderResponse> {
    const response = await apiClient.post<CreateOrderResponse>(
      "/order/qr",
      data
    );

    return response.data;
  },

  /**
   * Create pending order from reservation
   * POST /api/order/reservation
   */
  async createPendingOrderFromReservation(
    data: CreateOrderFromReservation
  ): Promise<CreateOrderResponse> {
    const response = await apiClient.post<CreateOrderResponse>(
      "/order/reservation",
      data
    );

    return response.data;
  },

  /**
   * Create walk-in order
   * POST /api/order/walkin
   */
  async createWalkInOrder(
    data: CreateWalkInOrder
  ): Promise<CreateOrderResponse> {
    const response = await apiClient.post<CreateOrderResponse>(
      "/order/walkin",
      data
    );

    return response.data;
  },

  /**
   * Get order by ID - For tracking
   * GET /api/order/tracking/:id
   */
  async getOrderForTracking(orderId: number): Promise<Order> {
    const response = await apiClient.get<Order>(`/order/tracking/${orderId}`, {
      useCache: false,
    });

    return response.data;
  },

  /**
   * Get order by ID
   * GET /api/order/:id
   */
  async getOrderById(orderId: number): Promise<Order> {
    const response = await apiClient.get<Order>(`/order/${orderId}`, {
      useCache: false,
    });

    return response.data;
  },

  /**
   * Confirm order payment (used by payment service)
   * POST /api/order/:orderId/confirm-payment
   */
  async confirmOrderPayment(
    orderId: number,
    paymentId: number
  ): Promise<Order> {
    const response = await apiClient.post<Order>(
      `/order/${orderId}/confirm-payment`,
      { paymentId }
    );

    return response.data;
  },

  /**
   * Cancel order
   * POST /api/order/:orderId/cancel
   */
  async cancelOrder(orderId: number, reason?: string): Promise<Order> {
    const response = await apiClient.patch<Order>(`/order/${orderId}/cancel`, {
      reason,
      cancelationSource: "STAFF",
    });

    return response.data;
  },

  /**
   * Get orders with filters (for staff)
   * GET /api/orders
   */
  async getOrdersWithFilters(params: {
    status?: string;
    source?: string;
    tableId?: number;
    dateFrom?: string;
    dateTo?: string;
    customerName?: string;
    customerPhone?: string;
    page?: number;
    limit?: number;
  }): Promise<GetOrdersResponse> {
    const response = await apiClient.get<GetOrdersResponse>("/order", {
      params,
      useCache: false,
    });

    return response.data;
  },
};

export default orderApi;
