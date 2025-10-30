import { inject, injectable } from "tsyringe";
import { KitchenService } from "../services/KitchenService";
import { NextFunction, Request, Response } from "express";
import {
  CreateKitchenTicketDTO,
  MarkOrderItemReadyDTO,
  KitchenTicketSearchFiltersDTO,
} from "../dtos/KitchenDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class KitchenController {
  constructor(@inject(KitchenService) private kitchenService: KitchenService) {}

  async createKitchenTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateKitchenTicketDTO = req.body;
      const result = await this.kitchenService.createKitchenTicket(data);
      logger.info(`Kitchen ticket created successfully`, {
        ticketId: result.id,
        orderId: data.orderId,
      });

      return res.status(201).json({
        message: "Kitchen ticket created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async removeKitchenTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      await this.kitchenService.removeKitchenTicket(parseInt(orderId));
      logger.info(`Kitchen ticket removed successfully`, {
        orderId: parseInt(orderId),
      });

      return res.status(200).json({
        message: "Kitchen ticket removed successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  async markOrderItemReady(req: Request, res: Response, next: NextFunction) {
    try {
      const data: MarkOrderItemReadyDTO = req.body;
      await this.kitchenService.markOrderItemReady(data);
      logger.info(`Order item marked as ready`, {
        orderItemId: data.orderItemId,
      });

      return res.status(200).json({
        message: "Order item marked as ready",
      });
    } catch (error) {
      next(error);
    }
  }

  async getKitchenDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.kitchenService.getKitchenDashboard();
      logger.info(`Kitchen dashboard retrieved successfully`);

      return res.status(200).json({
        message: "Kitchen dashboard retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getActiveTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.kitchenService.getActiveTickets();
      logger.info(`Active kitchen tickets retrieved successfully`, {
        count: result.length,
      });

      return res.status(200).json({
        message: "Active kitchen tickets retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTicketByOrderId(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      const result = await this.kitchenService.getTicketByOrderId(
        parseInt(orderId)
      );

      if (!result) {
        return res.status(404).json({
          message: "Kitchen ticket not found",
        });
      }

      logger.info(`Kitchen ticket retrieved successfully`, {
        orderId: parseInt(orderId),
      });

      return res.status(200).json({
        message: "Kitchen ticket retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTicketsWithFilters(req: Request, res: Response, next: NextFunction) {
    try {
      // Parse tableIds (bisa single atau multiple, misal ?tableIds=1,2,3)
      let tableIds: number[] | undefined;
      if (req.query.tableIds) {
        tableIds = (req.query.tableIds as string)
          .split(",")
          .map((id) => parseInt(id.trim()))
          .filter((id) => !isNaN(id));
      } else if (req.query.tableId) {
        // Backward-compatible (kalau frontend lama masih kirim tableId tunggal)
        const singleId = parseInt(req.query.tableId as string);
        if (!isNaN(singleId)) tableIds = [singleId];
      }

      const filters: KitchenTicketSearchFiltersDTO = {
        status: req.query.status as
          | "PREPARING"
          | "READY"
          | "SERVED"
          | undefined,
        tableIds,
        dateFrom: req.query.dateFrom
          ? new Date(req.query.dateFrom as string)
          : undefined,
        dateTo: req.query.dateTo
          ? new Date(req.query.dateTo as string)
          : undefined,
      };

      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

      const result = await this.kitchenService.getTicketsWithFilters(
        filters,
        page,
        limit
      );

      logger.info(`Kitchen tickets retrieved successfully with filters`, {
        count: result.data.length,
        total: result.total,
        filters,
      });

      return res.status(200).json({
        message: "Kitchen tickets retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTableKitchenStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.kitchenService.getTableKitchenStatus();
      logger.info(`Table kitchen status retrieved successfully`);

      // Convert the Map to a simple object for JSON serialization
      const statusObject: Record<number, any> = {};
      result.forEach((value, key) => {
        statusObject[key] = value;
      });

      return res.status(200).json({
        message: "Table kitchen status retrieved successfully",
        data: statusObject,
      });
    } catch (error) {
      next(error);
    }
  }

  async performMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.kitchenService.performMaintenance();
      logger.info(`Kitchen maintenance completed`, {
        ticketsCleanedUp: result.ticketsCleanedUp,
      });

      return res.status(200).json({
        message: "Kitchen maintenance completed",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
