import { inject, injectable } from "tsyringe";
import { QRCodeRepository } from "../repositories/QRCodeRepository";
import { TableRepository } from "../repositories/TableRepository";
import { StorageHelper } from "../../../common/utils/storageHelper";
import DatabaseService from "../../../config/db";
import { TableMapper } from "../mappers/TableMapper";
import {
  AssignQRCodeDTO,
  BatchAssignQRCodeDTO,
  QRCodeResponseDTO,
  QRCodeWithImageDTO,
  QRCodeScanResponseDTO,
} from "../dtos/TableDTOs";
import {
  BusinessLogicError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../../common/errors";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import { QRCodeScannedEvent } from "../events/TableEvents";
import { OrderStatus, TableStatus } from "../../../../prisma/generated/prisma";
import logger from "../../../common/utils/logger";
import { GuestSessionRepository } from "../../../common/db/GuestSessionRepository";

@injectable()
export class QRCodeService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(QRCodeRepository) private qrCodeRepository: QRCodeRepository,
    @inject(TableRepository) private tableRepository: TableRepository,
    @inject(StorageHelper) private storageHelper: StorageHelper,
    @inject(GuestSessionRepository)
    private guestSessionRepository: GuestSessionRepository,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // CORE QR CODE LIFECYCLE
  // ===============================================

  async createQRCodeWithImage(
    tableId: number,
    tableLabel: string
  ): Promise<QRCodeWithImageDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // Validate table
      const table = await this.tableRepository.findById(tableId, tx);
      if (!table) {
        throw new NotFoundError("Table", tableId);
      }

      // Generate unique QR code with retry logic built into storage helper
      const qrCodeString = await this.generateUniqueCode(tx);

      // Create QR code record
      const qrCode = await this.qrCodeRepository.create(
        qrCodeString,
        tableId,
        tx
      );

      // Generate and save image
      const qrImageUrl = await this.storageHelper.generateAndSaveQRImage(
        qrCodeString
      );

      // Update with image URL
      await this.qrCodeRepository.updateImageUrl(qrCode.id, qrImageUrl, tx);

      return TableMapper.toQRCodeWithImageDTO(
        { ...qrCode, imageUrl: qrImageUrl },
        qrImageUrl
      );
    });
  }

  async assignQRCodeToTable(
    data: AssignQRCodeDTO
  ): Promise<QRCodeWithImageDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const { qrCodeId, tableId } = data;

      // Validate both QR code and table exist
      const [qrCode, table] = await Promise.all([
        this.qrCodeRepository.findById(qrCodeId, tx),
        this.tableRepository.findById(tableId, tx),
      ]);

      if (!qrCode) throw new NotFoundError("QR Code", qrCodeId);
      if (!table) throw new NotFoundError("Table", tableId);

      // Business logic: Check assignment conflicts
      this.validateQRAssignment(qrCode, tableId);
      await this.validateTableAvailability(tableId, qrCodeId, tx);

      // Perform assignment
      await this.qrCodeRepository.assignToTable(qrCodeId, tableId, tx);

      // Generate image if not exists
      const imageUrl = await this.ensureQRImage(qrCode);

      const updatedQrCode = await this.qrCodeRepository.findById(qrCodeId, tx);
      return TableMapper.toQRCodeWithImageDTO(updatedQrCode!, imageUrl);
    });
  }

  async unassignQRCodeFromTable(qrCodeId: number): Promise<void> {
    await this.databaseService.transaction(async (tx) => {
      const qrCode = await this.qrCodeRepository.findById(qrCodeId, tx);

      if (!qrCode) throw new NotFoundError("QR Code", qrCodeId);
      if (!qrCode.tableId)
        throw new ConflictError("QR Code is not assigned to any table");

      await this.qrCodeRepository.unassignedFromTable(qrCodeId, tx);
    });
  }

  async regenerateQRCodeImage(qrCodeId: number): Promise<QRCodeWithImageDTO> {
    const qrCode = await this.qrCodeRepository.findById(qrCodeId);
    if (!qrCode) throw new NotFoundError("QR Code", qrCodeId);

    const qrImageUrl = await this.storageHelper.generateAndSaveQRImage(
      qrCode.code
    );

    await this.qrCodeRepository.updateImageUrl(qrCode.id, qrImageUrl);

    return TableMapper.toQRCodeWithImageDTO(qrCode, qrImageUrl);
  }

  // ===============================================
  // CORE FEATURE (Scanning) - MULTI-DEVICE SUPPORT
  // ===============================================

  async scanQRCode(
    qrCodeString: string,
    deviceId: string,
    customerIp?: string
  ): Promise<QRCodeScanResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // === Step 1: Validate QR & Table ===
      const qrCode = await this.qrCodeRepository.findByCodeWithTable(
        qrCodeString,
        tx
      );
      if (!qrCode) throw new NotFoundError("QR Code", qrCodeString);

      const table = qrCode.table;
      if (!table) throw new BusinessLogicError("Table not found");

      // === Step 2: Check existing sessions ===
      const [activeSessionCount, existingSessionForDevice] = await Promise.all([
        this.guestSessionRepository.countActiveLockForTable(table.id, tx),
        this.guestSessionRepository.findByDeviceAndTable(
          deviceId,
          table.id,
          tx
        ),
      ]);

      // === Step 3: Find active orders for this table ===
      const activeOrders =
        table.orderTables
          ?.map((ot) => ot.order)
          ?.filter(
            (o) => o && ["PENDING", "PREPARING", "READY"].includes(o.status)
          ) || [];

      const result = TableMapper.toQRCodeScanResponseDTO({ ...qrCode, table });

      // ========================================
      // CASE 1: Device ini sudah punya session
      // ========================================
      if (existingSessionForDevice) {
        // ✅ CRITICAL: Filter active order by THIS session's order
        const myActiveOrder = activeOrders.find(
          (o) => o.guestSessionId === existingSessionForDevice.id
        );

        logger.info("🔄 Existing device rescanned QR", {
          deviceId,
          tableId: table.id,
          sessionId: existingSessionForDevice.id,
          hasActiveOrder: !!myActiveOrder,
        });

        return {
          ...result,
          sessionId: existingSessionForDevice.id,
          canProceed: !myActiveOrder,
          activeOrder: myActiveOrder ? this.mapOrderToDTO(myActiveOrder) : null,
        };
      }

      // ========================================
      // CASE 2: Max 4 devices limit reached
      // ========================================
      if (activeSessionCount >= 4) {
        throw new ValidationError(
          "Maksimal 4 pelanggan dapat memesan dari meja ini. Silakan gunakan device lain atau tunggu pelanggan lain selesai."
        );
      }

      // ========================================
      // CASE 3: New scan - create session
      // ========================================
      const SEVEN_MINUTES = 7 * 60 * 1000; // 7 minutes timeout
      const newSession = await this.guestSessionRepository.upsert(
        {
          deviceId,
          tableId: table.id,
          qrCodeString,
          expiresAt: new Date(Date.now() + SEVEN_MINUTES),
        },
        tx
      );

      logger.info("New guest session created", {
        sessionId: newSession.id,
        deviceId,
        tableId: table.id,
        activeSessionCount: activeSessionCount + 1,
      });

      // Emit event HANYA untuk scan baru
      await this.eventBus
        .publish(
          QRCodeScannedEvent.name,
          new QRCodeScannedEvent(
            table.id,
            table.label,
            qrCodeString,
            false,
            customerIp
          )
        )
        .catch((err) =>
          logger.error("Failed to emit QRCodeScannedEvent", { error: err })
        );

      return {
        ...result,
        sessionId: newSession.id,
        canProceed: true,
        activeOrder: null,
      };
    });
  }

  // ===============================================
  // BATCH OPERATIONS
  // ===============================================

  async batchCreateQRCodes(count: number): Promise<QRCodeWithImageDTO[]> {
    // Generate unique codes in memory first
    const codes = await this.generateUniqueCodes(count);

    const createdCodes = await this.databaseService.transaction(async (tx) => {
      // Create QR codes in batch
      return await this.qrCodeRepository.batchCreate(tx, codes);
    });
    // Generate images in controlled batches to avoid overwhelming storage service
    return await this.generateImagesInBatches(createdCodes);
  }

  async batchAssignQRCodes(
    data: BatchAssignQRCodeDTO
  ): Promise<QRCodeWithImageDTO[]> {
    return await this.databaseService.transaction(async (tx) => {
      const { assignments } = data;

      // Validate all entities exist before processing
      await this.validateBatchEntities(assignments, tx);

      // Perform batch assignment
      const results = await Promise.all(
        assignments.map(({ qrCodeId, tableId }) =>
          this.qrCodeRepository.assignToTable(qrCodeId, tableId, tx)
        )
      );

      // Return updated QR codes with images
      return results.map((qrCode) =>
        TableMapper.toQRCodeWithImageDTO(qrCode, qrCode.imageUrl || "")
      );
    });
  }

  // ===============================================
  // QUERYING & DISCOVERY
  // ===============================================

  async getAllQRCodes(
    page: number = 1,
    limit: number = 20,
    includeAssigned: boolean = true
  ) {
    const result = await this.qrCodeRepository.findAllWithPagination(
      page,
      limit,
      includeAssigned
    );

    const qrCodes = result.data.map((qr) =>
      TableMapper.toQRCodeWithTableDTO(qr)
    );

    return {
      data: qrCodes,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getUnassignedQRCodes(limit: number = 50): Promise<QRCodeResponseDTO[]> {
    const qrcodes = await this.qrCodeRepository.findUnassigned(limit);
    return TableMapper.toQRCodeResponseDTOs(qrcodes);
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  private async generateUniqueCode(
    tx?: any,
    maxRetries: number = 3
  ): Promise<string> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const code = this.storageHelper.generateUniqueQRCodeString();
      const existing = await this.qrCodeRepository.findByCode(code, tx);

      if (!existing) return code;

      if (attempt < maxRetries - 1) {
        await new Promise((resolve) =>
          setTimeout(resolve, 100 * (attempt + 1))
        );
      }
    }

    throw new BusinessLogicError(
      "Failed to generate unique QR code after multiple attempts"
    );
  }

  private async generateUniqueCodes(count: number): Promise<string[]> {
    const codes: string[] = [];
    const maxAttempts = count * 2;
    let attempts = 0;

    while (codes.length < count && attempts < maxAttempts) {
      const newCode = this.storageHelper.generateUniqueQRCodeString();
      if (!codes.includes(newCode)) {
        codes.push(newCode);
      }
      attempts++;
    }

    if (codes.length < count) {
      throw new BusinessLogicError("Could not generate enough unique QR codes");
    }

    // Check database for conflicts
    const existingCodes = await this.qrCodeRepository.findByCodes(codes);
    if (existingCodes.length > 0) {
      throw new ConflictError(
        `Some codes already exist: ${existingCodes
          .map((c) => c.code)
          .join(", ")}`
      );
    }

    return codes;
  }

  private async generateImagesInBatches(
    qrCodes: any[]
  ): Promise<QRCodeWithImageDTO[]> {
    const results: QRCodeWithImageDTO[] = [];
    const batchSize = 5;

    for (let i = 0; i < qrCodes.length; i += batchSize) {
      const batch = qrCodes.slice(i, i + batchSize);

      const batchResults = await Promise.all(
        batch.map(async (qr) => {
          const imageUrl = await this.storageHelper
            .generateAndSaveQRImage(qr.code)
            .catch((error) => {
              console.error(`Failed to generate image for QR ${qr.id}:`, error);
              return "";
            });

          if (imageUrl) {
            await this.qrCodeRepository.updateImageUrl(qr.id, imageUrl);
          }

          return TableMapper.toQRCodeWithImageDTO(qr, imageUrl);
        })
      );

      results.push(...batchResults);
    }

    return results;
  }

  private validateQRAssignment(qrCode: any, tableId: number): void {
    if (qrCode.tableId && qrCode.tableId !== tableId) {
      throw new ConflictError(
        `QR Code is already assigned to table ${qrCode.tableId}`
      );
    }
  }

  private async validateTableAvailability(
    tableId: number,
    qrCodeId: number,
    tx?: any
  ): Promise<void> {
    const existingTableQR = await this.qrCodeRepository.findByTableId(
      tableId,
      tx
    );
    if (existingTableQR && existingTableQR.id !== qrCodeId) {
      throw new ConflictError(
        `Table already has QR Code ${existingTableQR.id} assigned`
      );
    }
  }

  private async ensureQRImage(qrCode: any): Promise<string> {
    if (qrCode.imageUrl) return qrCode.imageUrl;

    const imageUrl = await this.storageHelper
      .generateAndSaveQRImage(qrCode.code)
      .catch((error) => {
        console.error("Failed to generate QR image:", error);
        return "";
      });

    if (imageUrl) {
      await this.qrCodeRepository.updateImageUrl(qrCode.id, imageUrl);
    }

    return imageUrl;
  }

  private async validateBatchEntities(
    assignments: { qrCodeId: number; tableId: number }[],
    tx?: any
  ): Promise<void> {
    const qrCodeIds = assignments.map((a) => a.qrCodeId);
    const tableIds = assignments.map((a) => a.tableId);

    const [qrCodes, tables] = await Promise.all([
      Promise.all(
        qrCodeIds.map((id) => this.qrCodeRepository.findById(id, tx))
      ),
      Promise.all(tableIds.map((id) => this.tableRepository.findById(id, tx))),
    ]);

    const notFoundQRs = qrCodeIds.filter((id, index) => !qrCodes[index]);
    const notFoundTables = tableIds.filter((id, index) => !tables[index]);

    if (notFoundQRs.length > 0) {
      throw new NotFoundError("QR Codes", notFoundQRs.join(", "));
    }

    if (notFoundTables.length > 0) {
      throw new NotFoundError("Tables", notFoundTables.join(", "));
    }
  }

  private mapOrderToDTO(order: any): {
    id: number;
    status: OrderStatus;
    totalAmount: number;
  } {
    if (!order) return null as any;

    const raw = order.totalAmount as any;

    const totalAmount =
      raw == null
        ? 0
        : typeof raw === "object" && typeof raw.toNumber === "function"
        ? raw.toNumber()
        : Number(raw);

    return {
      id: order.id,
      status: order.status,
      totalAmount,
    };
  }
}
