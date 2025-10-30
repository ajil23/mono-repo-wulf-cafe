import { inject, injectable } from "tsyringe";
import { QRCode } from "../../../../prisma/generated/prisma";
import { Prisma } from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";

// Type for QR code with complete table and order relations
type QRCodeWithTableAndOrders = Prisma.QRCodeGetPayload<{
  include: {
    table: {
      include: {
        orderTables: {
          include: {
            order: true;
          };
        };
      };
    };
  };
}>;

@injectable()
export class QRCodeRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    code: string,
    tableId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode> {
    return await this.db(tx).qRCode.create({
      data: { code: code.trim(), tableId },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode | null> {
    return await this.db(tx).qRCode.findUnique({
      where: { id },
      include: { table: true },
    });
  }

  async findByCode(
    code: string,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode | null> {
    return await this.db(tx).qRCode.findUnique({
      where: { code },
      include: { table: true },
    });
  }

  async findByCodeWithTable(
    code: string,
    tx?: Prisma.TransactionClient
  ): Promise<QRCodeWithTableAndOrders | null> {
    return await this.db(tx).qRCode.findUnique({
      where: { code },
      include: {
        table: {
          include: {
            orderTables: {
              include: {
                order: true,
              },
            },
          },
        },
      },
    });
  }

  async findByTableId(
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode | null> {
    return await this.db(tx).qRCode.findFirst({
      where: { tableId },
      include: { table: true },
    });
  }

  async updateImageUrl(
    id: number,
    imageUrl: string,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode> {
    return await this.db(tx).qRCode.update({
      where: { id },
      data: { imageUrl },
    });
  }

  // ==================== ASSIGNMENT OPERATIONS ====================

  async assignToTable(
    qrCodeId: number,
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode> {
    return await this.db(tx).qRCode.update({
      where: { id: qrCodeId },
      data: { tableId },
      include: { table: true },
    });
  }

  async unassignedFromTable(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode> {
    return await this.db(tx).qRCode.update({
      where: { id },
      data: { tableId: null },
    });
  }

  // ==================== QUERY AND FILTERING ====================

  async findUnassigned(
    limit: number = 50,
    tx?: Prisma.TransactionClient
  ): Promise<QRCode[]> {
    return await this.db(tx).qRCode.findMany({
      where: { tableId: null },
      take: limit,
      orderBy: { createdAt: "asc" },
    });
  }

  async findAllWithPagination(
    page: number = 1,
    limit: number = 20,
    includeAssigned: boolean = true,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;
    const whereClause = includeAssigned ? {} : { tableId: null };

    const [qrCodes, total] = await Promise.all([
      this.db(tx).qRCode.findMany({
        where: whereClause,
        include: { table: true },
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.db(tx).qRCode.count({
        where: whereClause,
      }),
    ]);

    return { data: qrCodes, total };
  }

  // ==================== BATCH OPERATIONS ====================

  async findByCodes(
    codes: string[],
    tx?: Prisma.TransactionClient
  ): Promise<{ code: string }[]> {
    return await this.db(tx).qRCode.findMany({
      where: { code: { in: codes } },
      select: { code: true },
    });
  }

  async batchCreate(
    tx: Prisma.TransactionClient,
    codes: string[]
  ): Promise<QRCode[]> {
    // Create the records
    await this.db(tx).qRCode.createMany({
      data: codes.map((code) => ({ code })),
      skipDuplicates: true,
    });

    // Return the created records in order
    return await this.db(tx).qRCode.findMany({
      where: { code: { in: codes } },
      orderBy: { createdAt: "asc" },
    });
  }
}
