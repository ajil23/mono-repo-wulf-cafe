import { inject, injectable } from "tsyringe";
import { PrepTime, Prisma } from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";

@injectable()
export class PrepTimeRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: {
      orderItemId: number;
      estimatedMinutes?: number;
      startedAt?: Date;
    },
    tx?: Prisma.TransactionClient
  ): Promise<PrepTime> {
    return await this.db(tx).prepTime.create({
      data: {
        orderItemId: data.orderItemId,
        estimatedMinutes: data.estimatedMinutes,
        startedAt: data.startedAt || new Date(),
      },
    });
  }

  async findByOrderItemId(
    orderItemId: number,
    tx?: Prisma.TransactionClient
  ): Promise<PrepTime | null> {
    return await this.db(tx).prepTime.findUnique({
      where: { orderItemId },
    });
  }

  async updateActualTime(
    orderItemId: number,
    actualMinutes: number,
    completedAt: Date = new Date(),
    tx?: Prisma.TransactionClient
  ): Promise<PrepTime> {
    return await this.db(tx).prepTime.update({
      where: { orderItemId },
      data: {
        actualMinutes,
        completedAt,
      },
    });
  }

  async findByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<PrepTime[]> {
    return await this.db(tx).prepTime.findMany({
      where: {
        orderItem: {
          orderId,
        },
      },
      include: {
        orderItem: true,
      },
    });
  }

  // ==================== ANALYTICS QUERIES ====================

  async getAverageTimeByMenuItem(
    menuItemId: number,
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<number | null> {
    const whereClause: any = {
      orderItem: { menuItemId },
      actualMinutes: { not: null },
    };

    if (dateFrom || dateTo) {
      whereClause.completedAt = {};
      if (dateFrom) whereClause.completedAt.gte = dateFrom;
      if (dateTo) whereClause.completedAt.lte = dateTo;
    }

    const result = await this.db(tx).prepTime.aggregate({
      where: whereClause,
      _avg: {
        actualMinutes: true,
      },
    });

    return result._avg.actualMinutes || null;
  }

  async getKitchenStats(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    averageTime: number;
    totalCompleted: number;
    onTimePercentage: number;
  }> {
    const completedItems = await this.db(tx).prepTime.findMany({
      where: {
        completedAt: {
          gte: dateFrom,
          lte: dateTo,
        },
        actualMinutes: { not: null },
      },
    });

    const totalCompleted = completedItems.length;
    const averageTime =
      totalCompleted > 0
        ? completedItems.reduce(
            (sum, item) => sum + (item.actualMinutes || 0),
            0
          ) / totalCompleted
        : 0;

    const onTimeItems = completedItems.filter(
      (item) =>
        item.estimatedMinutes &&
        item.actualMinutes &&
        item.actualMinutes <= item.estimatedMinutes
    ).length;

    const onTimePercentage =
      totalCompleted > 0 ? (onTimeItems / totalCompleted) * 100 : 0;

    return {
      averageTime: Math.round(averageTime),
      totalCompleted,
      onTimePercentage: Math.round(onTimePercentage),
    };
  }
}
