import { inject, injectable } from "tsyringe";
import { TableService } from "../services/TableService";
import { NextFunction, Request, Response } from "express";
import {
  AssignQRCodeDTO,
  BatchAssignQRCodeDTO,
  CreateTableDTO,
} from "../dtos/TableDTOs";
import { TableStatus } from "../../../../prisma/generated/prisma";
import logger from "../../../common/utils/logger";

@injectable()
export class TableController {
  constructor(@inject(TableService) private tableService: TableService) {}

  async createTableWithQRCode(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateTableDTO = req.body;
      const result = await this.tableService.createTableWithQRCode(data);
      logger.info(`Table with QR code created successfully`, {
        tableId: result.table.id,
      });

      return res.status(201).json({
        message: "Table with QR code created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async createTableOnly(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateTableDTO = req.body;
      const result = await this.tableService.createTableOnly(data);
      logger.info(`Table created successfully`, { tableId: result.id });

      return res.status(201).json({
        message: "Table created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAllTables(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const status = req.query.status as string | undefined;

      const result = await this.tableService.getAllTables(status, page, limit);
      logger.info(`All tables retrieved successfully`, {
        count: result.data.length,
      });

      return res.status(200).json({
        message: "All tables retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async assignQRCodeToTable(req: Request, res: Response, next: NextFunction) {
    try {
      const data: AssignQRCodeDTO = req.body;

      const result = await this.tableService.assignQRCodeToTable(data);
      logger.info(`QR code successfully assigned to table`, {
        tableId: data.tableId,
        qrCodeId: data.qrCodeId,
      });

      return res.status(200).json({
        message: "QR code successfully assigned to table",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async generateAndAssignQRCode(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { tableId } = req.params;

      const result = await this.tableService.generateAndAssignQRCode(
        Number(tableId)
      );
      logger.info(`QR code generated and assigned to table`, { tableId });

      return res.status(201).json({
        message: "QR code generated and assigned to table successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getUnassignedQRCodes(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      const result = await this.tableService.getUnassignedQRCodes(limit);
      logger.info(`Unassigned QR codes retrieved`, { count: result.length });

      return res.status(200).json({
        message: "Unassigned QR codes retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async unassignQRCodeFromTable(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { tableId } = req.params;

      const result = await this.tableService.unassignQRCodeFromTable(
        Number(tableId)
      );
      logger.info(`QR code unassigned from table`, { tableId });

      return res.status(200).json({
        message: "QR code successfully unassigned from table",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async batchCreateQRCodes(req: Request, res: Response, next: NextFunction) {
    try {
      const { count } = req.body;

      const result = await this.tableService.batchCreateQRCodes(count);
      logger.info(`QR codes created in batch`, { count: result.length });

      return res.status(201).json({
        message: "QR codes created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // ADDITIONAL METHODS untuk management yang lebih lengkap
  // ===============================================

  /**
   * Scan QR Code
   * Ini yang akan dipanggil saat user scan QR code
   */
  async scanQRCode(req: Request, res: Response, next: NextFunction) {
    try {
      const { qrCodeString } = req.params;
      const { deviceId } = req.query;
      const customerIp = req.ip;

      const result = await this.tableService.scanQRCode(
        qrCodeString,
        deviceId as string,
        customerIp
      );
      logger.info(`QR code scanned successfully`, {
        qrCode: qrCodeString,
        tableId: result.table,
      });

      return res.status(200).json({
        message: "QR code scanned successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Available Tables - untuk workflow reservasi
   */
  async getAvailableTables(req: Request, res: Response, next: NextFunction) {
    try {
      const seats = req.query.seats ? Number(req.query.seats) : undefined;

      const result = await this.tableService.getAvailableTables(seats);
      logger.info(`Available tables retrieved`, {
        count: result.length,
        seats,
      });

      return res.status(200).json({
        message: "Available tables retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update Table Status - penting untuk workflow order
   */
  async updateTableStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableId } = req.params;
      const { status } = req.body;

      const result = await this.tableService.updateTableStatus(
        Number(tableId),
        status as TableStatus
      );
      logger.info(`Table status updated`, { tableId, status });

      return res.status(200).json({
        message: "Table status updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Table by ID - untuk detail management
   */
  async getTableById(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableId } = req.params;

      const result = await this.tableService.getTableById(Number(tableId));
      logger.info(`Table details retrieved`, { tableId });

      return res.status(200).json({
        message: "Table details retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update Table Info - untuk management
   */
  async updateTable(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableId } = req.params;
      const data: Partial<CreateTableDTO> = req.body;

      const result = await this.tableService.updateTable(Number(tableId), data);
      logger.info(`Table updated`, { tableId, updates: Object.keys(data) });

      return res.status(200).json({
        message: "Table updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get Tables by Status - untuk monitoring
   */
  async getTablesByStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { status } = req.params;

      const result = await this.tableService.getTablesByStatus(
        status as TableStatus
      );
      logger.info(`Tables retrieved by status`, {
        status,
        count: result.length,
      });

      return res.status(200).json({
        message: `Tables with status ${status} retrieved successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Batch Update Table Status - untuk operations
   */
  async batchUpdateTableStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { tableIds, status } = req.body;

      const result = await this.tableService.batchUpdateTableStatus(
        tableIds,
        status as TableStatus
      );
      logger.info(`Batch table status update`, {
        tableCount: tableIds.length,
        status,
        updated: result.updated,
      });

      return res.status(200).json({
        message: `${result.updated} tables status updated to ${status}`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Make maintenance table
   */
  async deleteTable(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableId } = req.params;

      const result = await this.tableService.deleteTable(Number(tableId));
      logger.info(`Table deleted (soft delete)`, { tableId });

      return res.status(200).json({
        message: "Table deleted successfully (set to MAINTENANCE)",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Batch Assign QR Codes - untuk bulk operations
   */
  async batchAssignQRCodes(req: Request, res: Response, next: NextFunction) {
    try {
      const data: BatchAssignQRCodeDTO = req.body;

      const result = await this.tableService.batchAssignQRCodes(data);
      logger.info(`Batch QR code assignment`, { count: result.length });

      return res.status(200).json({
        message: "QR codes assigned successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get All QR Codes - untuk management
   */
  async getAllQRCodes(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const includeAssigned = req.query.includeAssigned !== "false";

      const result = await this.tableService.getAllQRCodes(
        page,
        limit,
        includeAssigned
      );
      logger.info(`QR codes retrieved`, { count: result.data.length });

      return res.status(200).json({
        message: "QR codes retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Regenerate QR Code Image - untuk maintenance
   */
  async regenerateQRCodeImage(req: Request, res: Response, next: NextFunction) {
    try {
      const { qrCodeId } = req.params;

      const result = await this.tableService.regenerateQRCodeImage(
        Number(qrCodeId)
      );
      logger.info(`QR code image regenerated`, { qrCodeId });

      return res.status(200).json({
        message: "QR code image regenerated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // TABLE CLEANUP METHODS
  // ===============================================

  /**
   * Cleanup multiple tables in batch - changes status to AVAILABLE after cleaning
   */
  async cleanupTables(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableIds, cleanedByStaffId } = req.body;

      const result = await this.tableService.cleanupTables(
        tableIds,
        cleanedByStaffId || req.user?.id || 0
      );
      logger.info(`Batch table cleanup completed`, {
        tableCount: tableIds.length,
        updated: result.updated,
      });

      return res.status(200).json({
        message: `${result.updated} tables cleaned up successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
