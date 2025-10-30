import { inject, injectable } from "tsyringe";
import { TableRepository } from "../repositories/TableRepository";
import { QRCodeService } from "./QRCodeService";
import { GuestSessionRepository } from "../../../common/db/GuestSessionRepository";
import { TableMapper } from "../mappers/TableMapper";
import {
  AssignQRCodeDTO,
  BatchAssignQRCodeDTO,
  CafeTableResponseDTO,
  CreateTableDTO,
  QRCodeResponseDTO,
  QRCodeScanResponseDTO,
  QRCodeWithImageDTO,
} from "../dtos/TableDTOs";
import DatabaseService from "../../../config/db";
import {
  BusinessLogicError,
  ConflictError,
  DatabaseError,
  NotFoundError,
  ValidationError,
} from "../../../common/errors";
import { OrderStatus, TableStatus } from "../../../../prisma/generated/prisma";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  TablesBatchStatusUpdatedEvent,
  TablesCleanupCompletedEvent,
  TableStatusChangedEvent,
} from "../events/TableEvents";
import logger from "../../../common/utils/logger";

@injectable()
export class TableService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(TableRepository) private tableRepository: TableRepository,
    @inject(GuestSessionRepository)
    private guestSessionRepository: GuestSessionRepository,
    @inject(QRCodeService) private qrCodeService: QRCodeService,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // CORE TABLE MANAGEMENT
  // ===============================================

  async createTableWithQRCode(data: CreateTableDTO): Promise<{
    table: CafeTableResponseDTO;
    qrCode: QRCodeWithImageDTO;
  }> {
    // Create the table first in a transaction
    const table = await this.databaseService.transaction(async (tx) => {
      const createdTable = await this.createTableRecord(data, tx);

      // Validate table
      if (!createdTable.id) {
        throw new DatabaseError("Failed to create table. Table ID is invalid.");
      }

      return createdTable;
    });

    // Create QR code outside the transaction since table now exists
    const qrCode = await this.qrCodeService.createQRCodeWithImage(
      table.id,
      data.label
    );

    // Get updated table with QR code relation (this will fetch the updated table with QR code)
    const updatedTable = await this.getTableById(table.id);

    return { table: updatedTable, qrCode };
  }

  async createTableOnly(data: CreateTableDTO): Promise<CafeTableResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      return await this.createTableRecord(data, tx);
    });
  }

  async getAllTables(status?: string, page: number = 1, limit: number = 10) {
    const result = await this.tableRepository.findAll(status, page, limit);
    const tables = TableMapper.toCafeTableResponseDTOs(result.data);

    return {
      data: tables,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getTableById(tableId: number): Promise<CafeTableResponseDTO> {
    const table = await this.tableRepository.findById(tableId);
    if (!table) throw new NotFoundError("Table", tableId);

    return TableMapper.toCafeTableResponseDTO(table);
  }

  async getTablesByIds(tableIds: number[]): Promise<CafeTableResponseDTO[]> {
    const tables = await this.tableRepository.findManyByIds(tableIds);
    if (!tables.length) {
      throw new NotFoundError("Tables", tableIds.join(","));
    }

    return tables.map((table) => TableMapper.toCafeTableResponseDTO(table));
  }

  async updateTable(
    tableId: number,
    data: Partial<CreateTableDTO>
  ): Promise<CafeTableResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingTable = await this.tableRepository.findById(tableId, tx);
      if (!existingTable) {
        throw new NotFoundError("Table", tableId);
      }

      // Validasi label format
      if (data.label) {
        const labelRegex = /^[ISOG]\d+$/;
        if (!labelRegex.test(data.label)) {
          throw new ValidationError(
            "Invalid table label format. Must be: Category (I/S/O/G) + Number (e.g., I1, S01, O100)"
          );
        }

        const duplicateTable = await this.tableRepository.findByLabel(
          data.label,
          tx
        );
        if (duplicateTable && duplicateTable.id !== tableId) {
          throw new ConflictError(
            `Table with label "${data.label}" already exists`
          );
        }
      }

      // Validasi status change
      if (data.status) {
        const hasActiveOrder = this.checkHasActiveOrder(existingTable);

        if (data.status === TableStatus.AVAILABLE && hasActiveOrder) {
          throw new ValidationError(
            "Cannot set table to AVAILABLE while it has an active order"
          );
        }

        if (data.status === TableStatus.OCCUPIED && !hasActiveOrder) {
          throw new ValidationError(
            "Cannot manually set table to OCCUPIED without an active order"
          );
        }

        // CRITICAL: Validasi MAINTENANCE dengan active order
        if (data.status === TableStatus.MAINTENANCE && hasActiveOrder) {
          throw new ValidationError(
            "Cannot set table to MAINTENANCE while it has an active order. Please complete or cancel the order first."
          );
        }
      }

      const updatedTable = await this.tableRepository.update(tableId, data, tx);

      if (data.status && data.status !== existingTable.status) {
        const event = new TablesBatchStatusUpdatedEvent(
          [updatedTable.id],
          data.status,
          1,
          undefined,
          new Date()
        );

        await this.eventBus
          .publish(TablesBatchStatusUpdatedEvent.name, event)
          .catch((error) => {
            logger.error("Failed to emit TablesBatchStatusUpdatedEvent", {
              tableIds: [updatedTable.id],
              newStatus: data.status,
              error,
            });
          });
      }

      return TableMapper.toCafeTableResponseDTO(updatedTable);
    });
  }

  async updateTableStatus(
    tableId: number,
    status: TableStatus,
    changedBy?: number
  ): Promise<CafeTableResponseDTO> {
    // Ambil status table sebelum diubah
    const currentTable = await this.getTableById(tableId);

    const previousStatus = currentTable.status;

    // Update status di DB dalam transaction
    const updatedTable = await this.databaseService.transaction(async (tx) => {
      const table = await this.tableRepository.findById(tableId, tx);
      if (!table) throw new NotFoundError("Table", tableId);

      const result = await this.tableRepository.updateStatus(
        tableId,
        status,
        tx
      );
      return TableMapper.toCafeTableResponseDTO(result);
    });

    // Emit event hanya jika status berubah
    if (previousStatus !== status) {
      const event = new TableStatusChangedEvent(
        tableId,
        currentTable.label,
        previousStatus ?? null,
        status,
        changedBy
      );

      await this.eventBus
        .publish(TableStatusChangedEvent.name, event)
        .catch((error) => {
          // Ganti console.error dengan logger
          logger.error("Failed to emit TableStatusChangedEvent", {
            tableId,
            previousStatus,
            newStatus: status,
            changedBy,
            error,
          });
        });
    }

    return updatedTable;
  }

  async batchUpdateTableStatus(
    tableIds: number[],
    status: TableStatus,
    changedBy?: number
  ): Promise<{ updated: number; tables: CafeTableResponseDTO[] }> {
    let result: { updated: number; tables: CafeTableResponseDTO[] };

    if (!tableIds || tableIds.length === 0) {
      result = { updated: 0, tables: [] };
    } else {
      result = await this.databaseService.transaction(async (tx) => {
        // Validate all tables exist
        const tables = await this.validateTableIds(tableIds, tx);

        // Perform batch update
        const updatedCount = await this.tableRepository.batchUpdateStatus(
          tableIds,
          status,
          tx
        );

        // Return updated table representations
        const updatedTables = tables.map((table) => {
          table.status = status;
          return TableMapper.toCafeTableResponseDTO(table);
        });

        return { updated: updatedCount, tables: updatedTables };
      });
    }

    // Emit batch update event (sama di semua case)
    const event = new TablesBatchStatusUpdatedEvent(
      tableIds,
      status,
      result.updated,
      changedBy
    );

    this.eventBus
      .publish(TablesBatchStatusUpdatedEvent.name, event)
      .catch((error) => {
        logger.error("Failed to emit TablesBatchStatusUpdatedEvent", {
          tableIds,
          newStatus: status,
          updatedCount: result.updated,
          changedBy,
          error,
        });
      });

    return result;
  }

  async deleteTable(tableId: number): Promise<CafeTableResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingTable = await this.tableRepository.findById(tableId, tx);
      if (!existingTable) {
        throw new NotFoundError("Table", tableId);
      }

      if (existingTable.status === TableStatus.MAINTENANCE) {
        throw new ValidationError("Table is already in maintenance mode");
      }

      const hasActiveOrder = this.checkHasActiveOrder(existingTable);
      if (hasActiveOrder) {
        throw new ValidationError(
          "Cannot delete table with active order. Please complete or cancel the order first."
        );
      }

      const deletedTable = await this.tableRepository.delete(tableId, tx);

      logger.info(`Table soft deleted (set to MAINTENANCE)`, {
        tableId,
        label: deletedTable.label,
      });

      const event = new TablesBatchStatusUpdatedEvent(
        [deletedTable.id],
        TableStatus.MAINTENANCE,
        1, // updatedCount
        undefined,
        new Date()
      );

      await this.eventBus
        .publish(TablesBatchStatusUpdatedEvent.name, event)
        .catch((error) => {
          logger.error("Failed to emit TablesBatchStatusUpdatedEvent", {
            tableIds: [deletedTable.id],
            newStatus: TableStatus.MAINTENANCE,
            error,
          });
        });

      return TableMapper.toCafeTableResponseDTO(deletedTable);
    });
  }

  // ===============================================
  // TABLE DISCOVERY & QUERYING
  // ===============================================

  // CORE FEATURE: Used for reservation workflow
  async getAvailableTables(seats?: number): Promise<CafeTableResponseDTO[]> {
    const allTables = await this.tableRepository.findAvailableTables(seats);

    // Filter for available tables (business logic)
    const availableTables = allTables.filter(
      (table) => !table.status || table.status === TableStatus.AVAILABLE
    );

    return TableMapper.toCafeTableResponseDTOs(availableTables);
  }

  async getTablesByStatus(
    status: TableStatus
  ): Promise<CafeTableResponseDTO[]> {
    const tables = await this.tableRepository.findByStatus(status);
    return TableMapper.toCafeTableResponseDTOs(tables);
  }

  // ===============================================
  // QR CODE INTEGRATION
  // ===============================================

  async assignQRCodeToTable(
    data: AssignQRCodeDTO
  ): Promise<CafeTableResponseDTO> {
    await this.qrCodeService.assignQRCodeToTable(data);
    return await this.getTableById(data.tableId);
  }

  async generateAndAssignQRCode(tableId: number): Promise<{
    table: CafeTableResponseDTO;
    qrCode: QRCodeWithImageDTO;
  }> {
    const table = await this.getTableById(tableId);

    // Business logic: Check if table already has QR code
    if (table.qrcode) {
      throw new ConflictError(
        `Table already has QR Code ${table.qrcode.id}. Use unassign first to replace.`
      );
    }

    const qrCode = await this.qrCodeService.createQRCodeWithImage(
      tableId,
      table.label
    );
    const updatedTable = await this.getTableById(tableId);

    return { table: updatedTable, qrCode };
  }

  async unassignQRCodeFromTable(
    tableId: number
  ): Promise<CafeTableResponseDTO> {
    const table = await this.getTableById(tableId);

    if (!table.qrcode) {
      throw new ConflictError("Table has no QR code assigned");
    }

    await this.qrCodeService.unassignQRCodeFromTable(table.qrcode.id);
    return await this.getTableById(tableId);
  }

  // CORE FEATURE: Primary entry point for customer orders via QR scan
  async scanQRCode(
    qrCodeString: string,
    deviceId: string,
    customerIp?: string
  ): Promise<QRCodeScanResponseDTO> {
    return await this.qrCodeService.scanQRCode(
      qrCodeString,
      deviceId,
      customerIp
    );
  }

  // ===============================================
  // DELEGATED QR CODE MANAGEMENT
  // ===============================================

  async getUnassignedQRCodes(limit: number = 50): Promise<QRCodeResponseDTO[]> {
    return await this.qrCodeService.getUnassignedQRCodes(limit);
  }

  async batchCreateQRCodes(count: number): Promise<QRCodeResponseDTO[]> {
    return await this.qrCodeService.batchCreateQRCodes(count);
  }

  async batchAssignQRCodes(
    data: BatchAssignQRCodeDTO
  ): Promise<QRCodeResponseDTO[]> {
    return await this.qrCodeService.batchAssignQRCodes(data);
  }

  async getAllQRCodes(
    page: number = 1,
    limit: number = 20,
    includeAssigned: boolean = true
  ) {
    return await this.qrCodeService.getAllQRCodes(page, limit, includeAssigned);
  }

  async regenerateQRCodeImage(qrCodeId: number): Promise<QRCodeWithImageDTO> {
    return await this.qrCodeService.regenerateQRCodeImage(qrCodeId);
  }

  // ===============================================
  // TABLE CLEANUP
  // ===============================================

  async cleanupTables(
    tableIds: number[],
    cleanedByStaffId: number
  ): Promise<{ updated: number; tables: CafeTableResponseDTO[] }> {
    if (!tableIds.length) {
      throw new ValidationError("No table IDs provided for cleanup");
    }

    const tables = await this.getTablesByIds(tableIds);
    if (!tables.length) {
      throw new NotFoundError("Tables", tableIds.join(","));
    }

    // === VALIDASI ===

    // Tidak boleh meja reserved
    const reservedTables = tables.filter(
      (t) => t.status === TableStatus.RESERVED
    );
    if (reservedTables.length) {
      throw new ConflictError(
        `Cannot clean up reserved tables: ${reservedTables
          .map((t) => t.label)
          .join(", ")}`
      );
    }

    // Tidak boleh punya reservation aktif
    const tablesWithActiveReservation = tables.filter((t) =>
      t.reservation?.some(
        (res) =>
          res.reservation?.status !== "COMPLETED" &&
          res.reservation?.status !== "CANCELED"
      )
    );
    if (tablesWithActiveReservation.length) {
      throw new ConflictError(
        `Some tables belong to active reservations: ${tablesWithActiveReservation
          .map((t) => t.label)
          .join(", ")}`
      );
    }

    // Tidak boleh ada order non-served

    const tablesWithActiveOrders = tables.filter((t) =>
      t.recentOrders?.some(
        (o) =>
          o.status !== OrderStatus.SERVED &&
          o.status !== OrderStatus.COMPLETED &&
          o.status !== OrderStatus.CANCELED
      )
    );
    if (tablesWithActiveOrders.length) {
      throw new ConflictError(
        `Cannot cleanup tables with active orders: ${tablesWithActiveOrders
          .map((t) => t.label)
          .join(", ")}`
      );
    }

    // Pastikan ada minimal satu served order
    const tablesWithoutServed = tables.filter(
      (t) => !t.recentOrders?.some((o) => o.status === "SERVED")
    );
    if (tablesWithoutServed.length === tables.length) {
      throw new ConflictError(
        `No served orders found for selected tables: ${tablesWithoutServed
          .map((t) => t.label)
          .join(", ")}`
      );
    }

    // Filter hanya table yang eligible untuk cleanup
    const tablesToCleanup = tables.filter(
      (t) =>
        t.status === TableStatus.OCCUPIED ||
        t.status === TableStatus.MAINTENANCE
    );

    if (!tablesToCleanup.length) {
      logger.info("No tables eligible for cleanup.", { tableIds });
      return { updated: 0, tables };
    }

    const tableIdsToUpdate = tablesToCleanup.map((t) => t.id);

    // === EXECUTION ===
    try {
      // Bersihkan guest session (kalau ada)
      await this.guestSessionRepository.deleteManyByTableIds(tableIdsToUpdate);

      const result = await this.batchUpdateTableStatus(
        tableIdsToUpdate,
        TableStatus.AVAILABLE,
        cleanedByStaffId
      );

      // Emit batch cleanup event
      const cleanupEvent = new TablesCleanupCompletedEvent(
        tableIdsToUpdate,
        cleanedByStaffId
      );
      await this.eventBus.publish(
        TablesCleanupCompletedEvent.name,
        cleanupEvent
      );

      logger.info("Tables cleanup completed", {
        tableIds: tableIdsToUpdate,
        cleanedByStaffId,
      });

      return result;
    } catch (error) {
      logger.error("Failed during cleanupTables", {
        tableIds,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // ===============================================
  // LISTENER METHODS
  // ===============================================

  async handleQrOrderCanceledBatch(
    tableIds: number[],
    orderId: number
  ): Promise<void> {
    const tablesToSetAvailable: number[] = [];

    for (const tableId of tableIds) {
      const currentTable = await this.getTableById(tableId);

      const hasOtherActiveOrders = currentTable.recentOrders?.some(
        (order) =>
          order.id !== orderId &&
          ["PENDING", "PREPARING", "READY"].includes(order.status)
      );

      if (!hasOtherActiveOrders) {
        tablesToSetAvailable.push(tableId);
      }
    }

    if (tablesToSetAvailable.length > 0) {
      await this.batchUpdateTableStatus(
        tablesToSetAvailable,
        TableStatus.AVAILABLE
      );
    }
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  private async createTableRecord(
    data: CreateTableDTO,
    tx?: any
  ): Promise<CafeTableResponseDTO> {
    const status = data.status || "AVAILABLE";

    await this.validateUniqueLabel(data.label, tx);

    const table = await this.tableRepository.create({ ...data, status }, tx);

    return TableMapper.toCafeTableResponseDTO(table);
  }

  private async validateUniqueLabel(label: string, tx?: any): Promise<void> {
    const existingTable = await this.tableRepository.findByLabel(label, tx);
    if (existingTable) {
      throw new ConflictError(`Table with label ${label} already exists`);
    }
  }

  private async validateTableIds(tableIds: number[], tx?: any): Promise<any[]> {
    const tables = await Promise.all(
      tableIds.map((id) => this.tableRepository.findById(id, tx))
    );

    const notFoundTables = tableIds.filter((id, index) => !tables[index]);

    if (notFoundTables.length > 0) {
      throw new NotFoundError("Tables", notFoundTables.join(", "));
    }

    return tables.filter(
      (table): table is NonNullable<typeof table> => table !== null
    );
  }

  private checkHasActiveOrder(table: any): boolean {
    // Check dine-in orders
    const dineInOrders =
      table.orderTables?.map((ot: any) => ot.order).filter(Boolean) || [];

    // Check reservation orders
    const reservationOrders =
      table.reservation?.flatMap((rt: any) => rt.reservation?.order ?? []) ??
      [];

    // Combine all orders
    const allOrders = [...dineInOrders, ...reservationOrders];

    // Find active order
    const activeOrder = allOrders.find(
      (o: any) =>
        o.status !== "COMPLETED" &&
        o.status !== "CANCELED" &&
        o.status !== "FAILED"
    );

    return !!activeOrder;
  }
}
