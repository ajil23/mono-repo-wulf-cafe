export interface StaffUser {
  id: number;
  username: string;
  email: string;
  role: {
    id: number;
    name: string;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Login response - matching backend AuthenticateStaffDTO
export interface StaffLoginResponse {
  message: string;
  staff: StaffUser;
  accessToken: string;
  refreshToken?: string;
}

// Logout response
export interface StaffLogoutResponse {
  message: string;
}

export interface CreateStaffData {
  username: string;
  email: string;
  password: string;
  roleId: number;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export interface StaffPagination {
  data: StaffUser[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
