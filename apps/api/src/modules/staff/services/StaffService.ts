import { inject, injectable } from "tsyringe";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { StaffRepository } from "../repositories/StaffRepository";
import {
  AuthenticateStaffDTO,
  CreateStaffDTO,
  StaffResponseDTO,
} from "../dtos/StaffDTOs";
import {
  AuthenticationError,
  BusinessLogicError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../../common/errors";
import DatabaseService from "../../../config/db";
import {
  blacklistToken,
  generateRefreshToken,
  generateToken,
  hashPassword,
  JWTPayload,
} from "../../../middleware/StaffMiddleware";
import config from "../../../config";
import { StaffMapper } from "../mappers/StaffMapper";

@injectable()
export class StaffService {
  constructor(
    @inject(StaffRepository) private staffRepository: StaffRepository,
    @inject(DatabaseService) private databaseService: DatabaseService
  ) {}

  // ===============================================
  // CORE STAFF MANAGEMENT
  // ===============================================
  async createStaff(data: CreateStaffDTO): Promise<StaffResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingUsername = await this.staffRepository.findByUsername(
        data.username
      );
      if (existingUsername) {
        throw new ConflictError(
          `Staff with this ${data.username} already exists.`
        );
      }

      const existingEmail = await this.staffRepository.findByEmail(data.email);
      if (existingEmail) {
        throw new ConflictError(`Staff with this ${data.email} already exists`);
      }

      const role = await tx.role.findUnique({ where: { id: data.roleId } });
      if (!role) {
        throw new ConflictError(`Role with ID ${data.roleId} does not exist.`);
      }

      this.validatePasswordStrength(data.password);

      const hashedPassword = await hashPassword(data.password);

      const staff = await this.staffRepository.create(
        {
          username: data.username,
          email: data.email,
          password: hashedPassword,
          roleId: data.roleId,
          refreshToken: data.refreshToken ?? "",
        },
        tx
      );

      return StaffMapper.toResponseDTO(staff);
    });
  }

  async getStaffList(page: number, limit: number) {
    const { data: staff, total } = await this.staffRepository.findAllActive(
      page,
      limit
    );

    return {
      data: staff.map((s) => StaffMapper.toResponseDTO(s)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  async updateStaff(
    id: number,
    data: Partial<CreateStaffDTO>
  ): Promise<StaffResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingStaff = await this.staffRepository.findById(id, tx);
      if (!existingStaff) {
        throw new NotFoundError("Staff", id);
      }

      // Cek username duplikat (jika diubah)
      if (data.username && data.username !== existingStaff.username) {
        const usernameExists = await this.staffRepository.findByUsername(
          data.username
        );
        if (usernameExists && usernameExists.id !== id) {
          throw new ConflictError(
            `Staff with username "${data.username}" already exists.`
          );
        }
      }

      // Cek email duplikat (jika diubah)
      if (data.email && data.email !== existingStaff.email) {
        const emailExists = await this.staffRepository.findByEmail(data.email);
        if (emailExists && emailExists.id !== id) {
          throw new ConflictError(
            `Staff with email "${data.email}" already exists.`
          );
        }
      }

      // Validasi role (jika diubah)
      if (data.roleId && data.roleId !== existingStaff.roleId) {
        const role = await tx.role.findUnique({ where: { id: data.roleId } });
        if (!role) {
          throw new NotFoundError("Role", data.roleId);
        }
      }

      // Update password (jika dikirim)
      let updatedPassword = existingStaff.password;
      if (data.password) {
        this.validatePasswordStrength(data.password);
        updatedPassword = await hashPassword(data.password);
      }

      // Update data
      const updatedStaff = await this.staffRepository.update(
        id,
        {
          username: data.username ?? existingStaff.username,
          email: data.email ?? existingStaff.email,
          password: updatedPassword,
          roleId: data.roleId ?? existingStaff.roleId,
          refreshToken: data.refreshToken ?? existingStaff.refreshToken,
        },
        tx
      );

      return StaffMapper.toResponseDTO(updatedStaff);
    });
  }

  async delete(id: number): Promise<void> {
    const staff = await this.staffRepository.findById(id);
    if (!staff) {
      throw new NotFoundError("Staff", id);
    }

    await this.staffRepository.softDelete(staff.id);
  }

  // ===============================================
  // AUTHENTICATION & SESSION
  // ===============================================

  async authenticateStaff(
    username: string,
    password: string
  ): Promise<AuthenticateStaffDTO> {
    const staff = await this.staffRepository.findByUsername(username);
    if (!staff) {
      throw new AuthenticationError("Invalid username");
    }

    const isPasswordMatch = await bcrypt.compare(password, staff.password);
    if (!isPasswordMatch) {
      throw new AuthenticationError("Invalid password");
    }

    const payload = {
      id: staff.id,
      email: staff.email,
      username: staff.username,
      role: {
        id: staff.roleId,
        name: staff.role.name,
      },
    };

    const accessToken = generateToken(payload);
    const refreshToken = generateRefreshToken(payload);

    return {
      staff: StaffMapper.toResponseDTO(staff),
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(refreshToken: string) {
    if (!refreshToken) {
      throw new ValidationError("Refresh token is required");
    }

    const decoded = jwt.verify(
      refreshToken,
      config.jwt.secret
    ) as JWTPayload & { id: string };

    const staff = await this.staffRepository.findById(decoded.id);
    if (!staff) {
      throw new AuthenticationError("Staff no longer exist");
    }

    const payload = {
      id: staff.id,
      email: staff.email,
      username: staff.username,
      role: {
        id: staff.roleId,
        name: staff.role.name,
      },
    };

    const newAccessToken = generateToken(payload);
    return { accessToken: newAccessToken, staff };
  }

  async logout(token: string): Promise<void> {
    if (!token) {
      throw new ValidationError("Token required for logout");
    }

    await blacklistToken(token);
  }

  // ===============================================
  // ACCOUNT MANAGEMENT
  // ===============================================

  async changePassword(
    id: number,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const staff = await this.staffRepository.findById(id);
    if (!staff) {
      throw new NotFoundError("Staff", id);
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      staff.password
    );

    if (!isCurrentPasswordValid) {
      throw new AuthenticationError("Current password is incorrect");
    }

    const isPasswordSameAsCurrentPassword = await bcrypt.compare(
      newPassword,
      staff.password
    );

    if (isPasswordSameAsCurrentPassword) {
      throw new ValidationError(
        " New password must be different from current password"
      );
    }

    this.validatePasswordStrength(newPassword);

    const hashedPassword = await hashPassword(newPassword);

    await this.staffRepository.changePassword(id, hashedPassword);
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  private validatePasswordStrength(password: string): void {
    if (password.length < 8) {
      throw new BusinessLogicError(
        "Password must be at least 8 characters long"
      );
    }

    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      throw new BusinessLogicError(
        "Password must contain at least one uppercase letter, one lowercase letter, and one number"
      );
    }
  }
}
