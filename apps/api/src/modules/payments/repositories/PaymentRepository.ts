import { inject, injectable } from "tsyringe";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import { CreatePaymentDTO, PaymentSearchFiltersDTO } from "../dtos/PaymentDTOs";
import {
  Payment,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from "../../../../prisma/generated/prisma";

@injectable()
export class PaymentRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ======================= CORE CRUD OPERATIONS ====================

  async create(
    data: CreatePaymentDTO,
    tx?: Prisma.TransactionClient
  ): Promise<Payment> {
    return await this.db(tx).payment.create({
      data: {
        orderId: data.orderId || undefined,
        reservationId: data.reservationId || undefined,
        method: data.method,
        gatewayRef: data.gatewayRef || undefined,
        amount: data.amount,
        status: "PENDING",
        rawMeta: data.rawMeta || undefined,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<Payment | null> {
    return await this.db(tx).payment.findUnique({ where: { id } });
  }

  async update(
    id: number,
    data: Partial<{
      status: PaymentStatus;
      gatewayRef: string;
      paidAt: Date;
      rawMeta: any;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<Payment> {
    return await this.db(tx).payment.update({
      where: { id },
      data,
    });
  }

  async updateStatus(
    id: number,
    status: PaymentStatus,
    paidAt?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<Payment> {
    return await this.db(tx).payment.update({
      where: { id },
      data: {
        status,
        ...(paidAt && { paidAt }),
      },
    });
  }

  // ======================= QUERY METHODS ====================

  async findByGatewayRef(
    gatewayRef: string,
    tx?: Prisma.TransactionClient
  ): Promise<Payment | null> {
    return await this.db(tx).payment.findFirst({
      where: { gatewayRef },
    });
  }

  async findByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<Payment[]> {
    return await this.db(tx).payment.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findByReservationId(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<Payment[]> {
    return await this.db(tx).payment.findMany({
      where: { reservationId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findWithFilters(
    filters: PaymentSearchFiltersDTO,
    page: number = 1,
    limit: number = 20,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.PaymentWhereInput = {};

    if (filters.orderId) {
      whereClause.orderId = filters.orderId;
    }

    if (filters.reservationId) {
      whereClause.reservationId = filters.reservationId;
    }

    if (filters.method) {
      whereClause.method = filters.method;
    }

    if (filters.status) {
      whereClause.status = filters.status;
    }

    if (filters.dateFrom || filters.dateTo) {
      whereClause.createdAt = {};
      if (filters.dateFrom) whereClause.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) whereClause.createdAt.lte = filters.dateTo;
    }

    if (filters.amountMin !== undefined || filters.amountMax !== undefined) {
      whereClause.amount = {};
      if (filters.amountMin !== undefined) {
        whereClause.amount.gte = filters.amountMin;
      }
      if (filters.amountMax !== undefined) {
        whereClause.amount.lte = filters.amountMax;
      }
    }

    if (filters.gatewayRef) {
      whereClause.gatewayRef = {
        contains: filters.gatewayRef,
        mode: "insensitive",
      };
    }

    const [payments, total] = await Promise.all([
      this.db(tx).payment.findMany({
        where: whereClause,
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.db(tx).payment.count({
        where: whereClause,
      }),
    ]);

    return { data: payments, total };
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  async findPendingPayments(
    limit?: number,
    tx?: Prisma.TransactionClient
  ): Promise<Payment[]> {
    return await this.db(tx).payment.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      ...(limit && { take: limit }),
    });
  }

  async findExpiredPendingPayments(
    expiredBefore: Date,
    tx?: Prisma.TransactionClient
  ): Promise<Payment[]> {
    return await this.db(tx).payment.findMany({
      where: {
        status: "PENDING",
        createdAt: { lt: expiredBefore },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async hasSuccessfulPaymentForOrder(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).payment.count({
      where: {
        orderId,
        status: "SUCCESS",
      },
    });
    return count > 0;
  }

  async isOrderInvalidForPayment(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const order = await this.db(tx).order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });

    if (!order) return true;

    return ["CANCELED", "COMPLETED", "SERVED"].includes(order.status);
  }

  async hasSuccessfulPaymentForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).payment.count({
      where: {
        reservationId,
        status: "SUCCESS",
      },
    });
    return count > 0;
  }

  // ==================== ANALYTICS QUERIES ====================

  async getPaymentSummary(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalPayments: number;
    totalAmount: number;
    successfulPayments: number;
    successfulAmount: number;
    failedPayments: number;
    pendingPayments: number;
  }> {
    const payments = await this.db(tx).payment.findMany({
      where: {
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      select: {
        status: true,
        amount: true,
      },
    });

    const totalPayments = payments.length;
    const totalAmount = payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    );

    const successfulPayments = payments.filter(
      (p) => p.status === "SUCCESS"
    ).length;
    const successfulAmount = payments
      .filter((p) => p.status === "SUCCESS")
      .reduce((sum, payment) => sum + Number(payment.amount), 0);

    const failedPayments = payments.filter((p) => p.status === "FAILED").length;
    const pendingPayments = payments.filter(
      (p) => p.status === "PENDING"
    ).length;

    return {
      totalPayments,
      totalAmount,
      successfulPayments,
      successfulAmount,
      failedPayments,
      pendingPayments,
    };
  }

  async getPaymentMethodBreakdown(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<
    Array<{
      method: PaymentMethod;
      count: number;
      amount: number;
      successCount: number;
      successAmount: number;
    }>
  > {
    const result = await this.db(tx).payment.groupBy({
      by: ["method", "status"],
      where: {
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      _count: {
        id: true,
      },
      _sum: {
        amount: true,
      },
    });

    const methodStats = new Map<
      PaymentMethod,
      {
        method: PaymentMethod;
        count: number;
        amount: number;
        successCount: number;
        successAmount: number;
      }
    >();

    result.forEach((item) => {
      const method = item.method;
      const count = item._count.id;
      const amount = Number(item._sum.amount) || 0;

      if (!methodStats.has(method)) {
        methodStats.set(method, {
          method,
          count: 0,
          amount: 0,
          successCount: 0,
          successAmount: 0,
        });
      }

      const stats = methodStats.get(method)!;
      stats.count += count;
      stats.amount += amount;

      if (item.status === "SUCCESS") {
        stats.successCount += count;
        stats.successAmount += amount;
      }
    });

    return Array.from(methodStats.values());
  }

  async countByStatus(
    status: PaymentStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).payment.count({
      where: { status },
    });
  }

  async getDailyPaymentStats(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<
    Array<{
      date: string;
      totalTransactions: number;
      totalAmount: number;
      successfulTransactions: number;
      successfulAmount: number;
    }>
  > {
    // Using raw query for date aggregation
    const result = await this.db(tx).$queryRaw<
      Array<{
        date: string;
        total_transactions: bigint;
        total_amount: number;
        successful_transactions: bigint;
        successful_amount: number;
      }>
    >`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as total_transactions,
        SUM(amount) as total_amount,
        COUNT(CASE WHEN status = 'SUCCESS' THEN 1 END) as successful_transactions,
        SUM(CASE WHEN status = 'SUCCESS' THEN amount ELSE 0 END) as successful_amount
      FROM "Payment"
      WHERE created_at >= ${dateFrom} AND created_at <= ${dateTo}
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `;

    return result.map((row) => ({
      date: row.date,
      totalTransactions: Number(row.total_transactions),
      totalAmount: row.total_amount || 0,
      successfulTransactions: Number(row.successful_transactions),
      successfulAmount: row.successful_amount || 0,
    }));
  }
}
