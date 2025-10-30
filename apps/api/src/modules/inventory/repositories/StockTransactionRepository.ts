import { Prisma, StockTransaction } from "../../../../prisma/generated/prisma";
import {
  CreateStockTransactionDTO,
  StockTransactionFiltersDTO,
} from "../dtos/InventoryDTOs";
import DatabaseService from "../../../config/db";
import { BaseRepository } from "../../../common/BaseRepository";
import { inject, injectable } from "tsyringe";

@injectable()
export class StockTransactionRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: CreateStockTransactionDTO,
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction> {
    const transaction = await this.db(tx).stockTransaction.create({
      data: {
        ingredientId: data.ingredientId,
        change: data.change,
        reason: data.reason,
        createdByStaffId: data.createdByStaffId,
      },
      include: {
        ingredient: true,
        orderItems: true,
      },
    });

    if (data.refOrderItemIds && data.refOrderItemIds.length > 0) {
      await this.db(tx).stockTransactionOrderItem.createMany({
        data: data.refOrderItemIds.map((id) => ({
          stockTransactionId: transaction.id,
          orderItemId: id,
        })),
      });
    }

    return transaction;
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).stockTransaction.findUnique({
      where: { id },
      include: {
        ingredient: true,
      },
    });
  }

  // ==================== QUERY WITH PROPER FILTER DTO ====================

  async findByIngredientId(
    ingredientId: number,
    limit?: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).stockTransaction.findMany({
      where: { ingredientId },
      include: {
        ingredient: true,
      },
      orderBy: { createdAt: "desc" },
      ...(limit && { take: limit }),
    });
  }

  async findByDateRange(
    dateFrom: Date,
    dateTo: Date,
    ingredientId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    let whereClause: Prisma.StockTransactionWhereInput = {
      createdAt: {
        gte: dateFrom,
        lte: dateTo,
      },
    };

    if (ingredientId) {
      whereClause.ingredientId = ingredientId;
    }

    return await this.db(tx).stockTransaction.findMany({
      where: whereClause,
      include: {
        ingredient: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findWithPagination(
    page: number = 1,
    limit: number = 20,
    filters?: StockTransactionFiltersDTO,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.StockTransactionWhereInput = {};

    // Ingredient filter
    if (filters?.ingredientId && Number.isInteger(filters.ingredientId)) {
      whereClause.ingredientId = filters.ingredientId;
    }

    // Date range filters
    if (filters?.dateFrom || filters?.dateTo) {
      whereClause.createdAt = {};
      if (filters.dateFrom) whereClause.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) whereClause.createdAt.lte = filters.dateTo;
    }

    // Text search in reason
    if (filters?.reasonContains?.trim()) {
      whereClause.reason = {
        contains: filters.reasonContains.trim(),
        mode: "insensitive",
      };
    }

    // Change type filter using simple comparison
    if (filters?.changeType) {
      switch (filters.changeType) {
        case "IN":
          whereClause.change = { gt: 0 };
          break;
        case "OUT":
          whereClause.change = { lt: 0 };
          break;
        // 'ALL' means no filter on change
      }
    }

    // Staff filter
    if (filters?.staffId && Number.isInteger(filters.staffId)) {
      whereClause.createdByStaffId = filters.staffId;
    }

    const [transactions, total] = await Promise.all([
      this.db(tx).stockTransaction.findMany({
        where: whereClause,
        include: {
          ingredient: true,
        },
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.db(tx).stockTransaction.count({
        where: whereClause,
      }),
    ]);

    return { data: transactions, total };
  }

  // ==================== AGGREGATE QUERIES ====================

  async getStockMovementSummary(
    ingredientId: number,
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{ stockIn: number; stockOut: number; netChange: number }> {
    const transactions = await this.db(tx).stockTransaction.findMany({
      where: {
        ingredientId,
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      select: { change: true },
    });

    const stockIn = transactions
      .filter((t) => t.change > 0)
      .reduce((sum, t) => sum + t.change, 0);

    const stockOut = Math.abs(
      transactions
        .filter((t) => t.change < 0)
        .reduce((sum, t) => sum + t.change, 0)
    );

    const netChange = stockIn - stockOut;

    return { stockIn, stockOut, netChange };
  }

  async getConsumptionByOrderItems(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).stockTransaction.findMany({
      where: {
        change: { lt: 0 },
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      include: {
        ingredient: true,
        orderItems: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  // ==================== BATCH OPERATIONS ====================

  async batchCreate(
    transactions: CreateStockTransactionDTO[],
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const createdTransactions = await Promise.all(
      transactions.map((t) =>
        this.db(tx).stockTransaction.create({
          data: {
            ingredientId: t.ingredientId,
            change: t.change,
            reason: t.reason || undefined,
            createdByStaffId: t.createdByStaffId || undefined,
          },
        })
      )
    );

    const pivotData = transactions.flatMap((t, index) => {
      if (!t.refOrderItemIds || t.refOrderItemIds.length === 0) return [];
      return t.refOrderItemIds.map((orderItemId) => ({
        stockTransactionId: createdTransactions[index].id,
        orderItemId,
      }));
    });

    if (pivotData.length > 0) {
      await this.db(tx).stockTransactionOrderItem.createMany({
        data: pivotData,
        skipDuplicates: true,
      });
    }

    return createdTransactions.length;
  }

  // ==================== STOCK RESERVE ====================

  async createReserve(
    data: {
      ingredientId: number;
      quantity: number;
      orderId: number;
      expiresAt: Date;
    },
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction> {
    return await this.db(tx).stockTransaction.create({
      data: {
        ingredientId: data.ingredientId,
        change: -data.quantity,
        type: "RESERVE",
        status: "ACTIVE",
        orderId: data.orderId,
        reason: `Stock reserved for order ${data.orderId}`,
        expiresAt: data.expiresAt,
      },
      include: {
        ingredient: true,
      },
    });
  }

  async batchCreateReserves(
    reserves: Array<{
      ingredientId: number;
      quantity: number;
      orderId: number;
      expiresAt: Date;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction[]> {
    const created = await Promise.all(
      reserves.map((reserve) => this.createReserve(reserve, tx))
    );
    return created;
  }

  async findActiveReservesByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction[]> {
    // Using Prisma raw query to implement FOR UPDATE locking
    const reserves = await this.db(tx).$queryRaw<StockTransaction[]>`
      SELECT * FROM "StockTransaction" 
      WHERE "orderId" = ${orderId} 
        AND type = 'RESERVE' 
        AND status = 'ACTIVE'
      FOR UPDATE
    `;

    // Then fetch with proper includes
    const reserveIds = reserves.map((reserve) => reserve.id);
    if (reserveIds.length === 0) return [];

    return await this.db(tx).stockTransaction.findMany({
      where: {
        id: { in: reserveIds },
      },
      include: {
        ingredient: true,
      },
    });
  }

  async convertReserveToDeduct(
    reserveTransactionId: number,
    refOrderItemIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<{
    reserveTransaction: StockTransaction;
    deductTransaction: StockTransaction;
  }> {
    const reserve = await this.db(tx).stockTransaction.findUnique({
      where: { id: reserveTransactionId },
      include: { ingredient: true },
    });

    if (!reserve || reserve.type !== "RESERVE" || reserve.status !== "ACTIVE") {
      throw new Error(`Invalid reserve transaction: ${reserveTransactionId}`);
    }

    const updatedReserve = await this.db(tx).stockTransaction.update({
      where: { id: reserveTransactionId },
      data: { status: "CONVERTED", convertedAt: new Date() },
      include: { ingredient: true },
    });

    const deduct = await this.db(tx).stockTransaction.create({
      data: {
        ingredientId: reserve.ingredientId,
        change: reserve.change,
        type: "DEDUCT",
        status: "ACTIVE",
        orderId: reserve.orderId,
        reason: `Converted from reserve for order ${reserve.orderId}`,
      },
      include: { ingredient: true },
    });

    if (refOrderItemIds && refOrderItemIds.length > 0) {
      await this.db(tx).stockTransactionOrderItem.createMany({
        data: refOrderItemIds.map((id) => ({
          stockTransactionId: deduct.id,
          orderItemId: id,
        })),
      });
    }

    return {
      reserveTransaction: updatedReserve,
      deductTransaction: deduct,
    };
  }

  async releaseReserve(
    reserveTransactionId: number,
    reason: string,
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction> {
    const reserve = await this.db(tx).stockTransaction.findUnique({
      where: { id: reserveTransactionId },
    });

    if (!reserve || reserve.type !== "RESERVE" || reserve.status !== "ACTIVE") {
      throw new Error(`Invalid reserve transaction: ${reserveTransactionId}`);
    }

    return await this.db(tx).stockTransaction.update({
      where: { id: reserveTransactionId },
      data: {
        status: "RELEASED",
        releasedAt: new Date(),
        reason: `${reserve.reason} - Released: ${reason}`,
      },
      include: { ingredient: true },
    });
  }

  async findExpiredReserves(
    tx?: Prisma.TransactionClient
  ): Promise<StockTransaction[]> {
    return await this.db(tx).stockTransaction.findMany({
      where: {
        type: "RESERVE",
        status: "ACTIVE",
        expiresAt: { lte: new Date() },
      },
      include: {
        ingredient: true,
      },
    });
  }

  async getReserveSummary(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalReserves: number;
    activeReserves: number;
    convertedReserves: number;
    releasedReserves: number;
  }> {
    const reserves = await this.db(tx).stockTransaction.findMany({
      where: {
        orderId,
        type: "RESERVE",
      },
    });

    return {
      totalReserves: reserves.length,
      activeReserves: reserves.filter((r) => r.status === "ACTIVE").length,
      convertedReserves: reserves.filter((r) => r.status === "CONVERTED")
        .length,
      releasedReserves: reserves.filter((r) => r.status === "RELEASED").length,
    };
  }

  async secureReservesByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).stockTransaction.updateMany({
      where: {
        orderId,
        type: "RESERVE",
        status: "ACTIVE",
      },
      data: {
        expiresAt: null,
      },
    });

    return result.count;
  }

  // ==================== ANALYTICAL QUERIES ====================

  async getMostConsumedIngredients(
    dateFrom: Date,
    dateTo: Date,
    limit: number = 10,
    tx?: Prisma.TransactionClient
  ): Promise<Array<{ ingredientId: number; _sum: { change: number | null } }>> {
    const result = await this.db(tx).stockTransaction.groupBy({
      by: ["ingredientId"],
      where: {
        change: { lt: 0 },
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      _sum: {
        change: true,
      },
      orderBy: {
        _sum: {
          change: "asc", // Most negative values (highest consumption) come first
        },
      },
      take: limit,
    });

    return result;
  }

  async getWastageReport(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).stockTransaction.findMany({
      where: {
        change: { lt: 0 },
        reason: { contains: "waste", mode: "insensitive" },
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      include: {
        ingredient: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }
}
