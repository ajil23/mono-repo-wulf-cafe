import { StaffResponseDTO } from "../dtos/StaffDTOs";

export class StaffMapper {
  static toResponseDTO(staff: any): StaffResponseDTO {
    return {
      id: staff.id,
      username: staff.username,
      email: staff.email,
      role: {
        id: staff.role.id,
        name: staff.role.name,
      },
      refreshToken: staff.refreshToken,
      isActive: staff.isActive,
      createdAt: staff.createdAt,
      updatedAt: staff.updatedAt,
    };
  }
}
