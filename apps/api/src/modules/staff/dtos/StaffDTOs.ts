export interface CreateStaffDTO {
  username: string;
  email: string;
  password: string;
  roleId: number;
  refreshToken?: string;
}

export interface AuthenticateStaffDTO {
  staff: StaffResponseDTO;
  accessToken: string;
  refreshToken: string;
}

export interface StaffResponseDTO {
  id: number;
  username: string;
  email: string;
  role: {
    id: number;
    name: string;
  };
  refreshToken?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
