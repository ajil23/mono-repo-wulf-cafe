import { apiClient } from "./client";
import type {
  ChangePasswordData,
  CreateStaffData,
  StaffLoginResponse,
  StaffLogoutResponse,
  StaffPagination,
  StaffUser,
} from "@wulfcafe/shared";

export const staffApi = {
  /**
   * Staff Login
   * POST /api/staff/login
   */
  async login(username: string, password: string): Promise<StaffLoginResponse> {
    const response = await apiClient.post<StaffLoginResponse>("/staff/login", {
      username,
      password,
    });
    return response.data;
  },

  /**
   * Staff Logout
   * POST /api/staff/logout
   */
  async logout(): Promise<StaffLogoutResponse> {
    const response = await apiClient.post<StaffLogoutResponse>("/staff/logout");
    return response.data;
  },

  /**
   * Refresh Token
   * POST /api/staff/refresh
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    const response = await apiClient.post<{ accessToken: string }>(
      "/staff/refresh",
      { refreshToken }
    );
    return response.data;
  },

  // ========================================
  // ADMIN STAFF MANAGEMENT
  // ========================================

  /**
   * Get All Staff (with pagination)
   * GET /api/staff/get?page=1&limit=20
   */
  async getAllStaff(params?: {
    page?: number;
    limit?: number;
  }): Promise<StaffPagination> {
    const response = await apiClient.get<StaffPagination>("/staff/get", {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 20,
      },
      useCache: false,
    });
    return response.data;
  },

  /**
   * Create Staff
   * POST /api/staff/register
   */
  async createStaff(data: CreateStaffData): Promise<StaffUser> {
    const response = await apiClient.post<StaffUser>("/staff/register", data);
    return response.data;
  },

  /**
   * Delete Staff (soft delete)
   * DELETE /api/staff/delete/:id
   */
  async deleteStaff(id: number): Promise<void> {
    await apiClient.delete(`/staff/delete/${id}`);
  },

  /**
   * Change Password
   * POST /api/staff/changePassword
   */
  async changePassword(data: ChangePasswordData): Promise<void> {
    await apiClient.post("/staff/changePassword", data);
  },

  /**
   * Update Staff
   * PUT /api/staff/update/:id
   */
  async updateStaff(id: number, data: Partial<CreateStaffData>): Promise<StaffUser> {
    const response = await apiClient.put<StaffUser>(`/staff/update/${id}`, data);
    return response.data;
  },
};

export default staffApi;
