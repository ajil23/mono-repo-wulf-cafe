import { inject, injectable } from "tsyringe";
import { StaffService } from "../services/StaffService";
import { NextFunction, Request, Response } from "express";
import { CreateStaffDTO } from "../dtos/StaffDTOs";
import logger from "../../../common/utils/logger";
import { getTokenFromRequest } from "../../../middleware/StaffMiddleware";

@injectable()
export class StaffController {
  constructor(@inject(StaffService) private staffService: StaffService) {}

  async createStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateStaffDTO = req.body;

      const result = await this.staffService.createStaff(data);

      logger.info(`Staff created successfully, ${result}`);

      return res.status(201).json({
        message: "Staff created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async authenticateStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const { username, password } = req.body;

      const result = await this.staffService.authenticateStaff(
        username,
        password
      );

      logger.info(`Staff logged in, ${username}`);

      return res.status(200).json({
        message: "Staff login successfuly",
        data: {
          staff: result?.staff,
          accessToken: result?.accessToken,
          refreshToken: result?.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getStaffList(req: Request, res: Response, next: NextFunction) {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await this.staffService.getStaffList(page, limit);
      logger.info(`Staff list retrieved successfully`);

      return res.status(200).json({
        message: "Staff list retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.body.refreshToken;

      const result = await this.staffService.refreshToken(refreshToken);

      logger.info(`Token refreshed for staff, ${result?.staff}`);

      return res.status(200).json({
        message: "Staff token refreshed successfuly",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const token = getTokenFromRequest(req);

      await this.staffService.logout(token!);
      logger.info(`Staff logged out: ${req.staff}`);

      res.clearCookie("refreshToken");
      return res.status(200).json({
        message: "Staff logged out successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.staff?.id;
      const { currentPassword, newPassword } = req.body;

      await this.staffService.changePassword(id!, currentPassword, newPassword);
      logger.info(`Password changed for staff: ${req.staff}`);

      return res.status(200).json({
        message: "Password changed successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);

      await this.staffService.delete(id!);
      logger.info(`Staff deleted for user: ${req.staff}`);

      return res.status(200).json({
        message: "Staff deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  async updateStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const data = req.body;

      const result = await this.staffService.updateStaff(id, data);

      logger.info(`Staff updated successfully, ID: ${id}`);

      return res.status(200).json({
        message: "Staff updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
