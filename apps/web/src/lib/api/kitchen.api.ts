import { apiClient } from "./client";
import type {
  KitchenDashboard,
  KitchenTicket,
  MarkOrderItemReady,
  KitchenFilters,
} from "@wulfcafe/shared";

export const kitchenApi = {
  /**
   * Get kitchen dashboard - Main dashboard view
   * GET /api/kitchen/dashboard
   */
  async getKitchenDashboard(): Promise<KitchenDashboard> {
    const response = await apiClient.get<KitchenDashboard>(
      "/kitchen/dashboard",
      { useCache: false } // Real-time data
    );

    return response.data;
  },

  /**
   * Get active tickets (PREPARING + READY)
   * GET /api/kitchen/active
   */
  async getActiveTickets(): Promise<KitchenTicket[]> {
    const response = await apiClient.get<KitchenTicket[]>("/kitchen/active", {
      useCache: false,
    });

    return response.data;
  },

  /**
   * Get ticket by order ID
   * GET /api/kitchen/order/:orderId
   */
  async getTicketByOrderId(orderId: number): Promise<KitchenTicket> {
    const response = await apiClient.get<KitchenTicket>(
      `/kitchen/order/${orderId}`,
      { useCache: false }
    );

    return response.data;
  },

  /**
   * Get tickets with filters
   * GET /api/kitchen?status=PREPARING&page=1&limit=50
   */
  async getTicketsWithFilters(
    filters?: KitchenFilters,
    page: number = 1,
    limit: number = 50
  ): Promise<{
    data: KitchenTicket[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const response = await apiClient.get<{
      data: KitchenTicket[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>("/kitchen", {
      params: {
        ...filters,
        page,
        limit,
      },
      useCache: false,
    });

    return response.data;
  },

  /**
   * Mark order item as ready
   * POST /api/kitchen/item/ready
   */
  async markOrderItemReady(data: MarkOrderItemReady): Promise<void> {
    await apiClient.post("/kitchen/item/ready", data);
  },
};

export default kitchenApi;
