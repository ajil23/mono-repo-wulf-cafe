import { inject, injectable } from "tsyringe";
import { Prisma } from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import {
  CreateKitchenTicketDTO,
  KitchenTicketSearchFiltersDTO,
} from "../dtos/KitchenDTOs";
import { KitchenMapper } from "../mappers/KitchenMapper";

@injectable()
export class KitchenRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: CreateKitchenTicketDTO,
    tx?: Prisma.TransactionClient
  ): Promise<any> {
    const ticketId = this.generateTicketId(data.orderId);

    const snapshot = KitchenMapper.buildSnapshotData(data.orderItems);

    const kitchenTicket = await this.db(tx).kitchenTicket.create({
      data: {
        id: ticketId,
        orderId: data.orderId,
        status: "PREPARING",
        tableLabel: data.tableLabels || [],
        customerName: data.customerName,
        notes: data.notes,
        snapshotData: snapshot,
      },
    });

    return {
      ...kitchenTicket,
      orderItems: snapshot.orderItems,
      tableLabels: kitchenTicket.tableLabel,
    };
  }

  async findById(
    ticketId: string,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    const ticket = await this.db(tx).kitchenTicket.findUnique({
      where: { id: ticketId },
    });

    if (!ticket) return null;

    const snapshot = KitchenMapper.parseSnapshotData(ticket.snapshotData);

    return {
      ...ticket,
      orderItems: snapshot.orderItems,
      tableLabels: ticket.tableLabel,
    };
  }

  async findByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    const ticket = await this.db(tx).kitchenTicket.findUnique({
      where: { orderId },
      include: { order: true },
    });

    if (!ticket) return null;

    const snapshot =
      typeof ticket.snapshotData === "object"
        ? ticket.snapshotData
        : JSON.parse(ticket.snapshotData as string);

    return {
      ...ticket,
      orderItems: snapshot.orderItems,
      tableLabels: ticket.tableLabel,
    };
  }

  async update(
    ticketId: string,
    updates: any,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    const updateData: any = { ...updates };

    if (updates.orderItems) {
      const snapshot = {
        orderItems: updates.orderItems,
      };
      updateData.snapshotData = snapshot;
      delete updateData.orderItems;
    }

    if (updates.tableLabels) {
      updateData.tableLabel = updates.tableLabels;
      delete updateData.tableLabels;
    }

    const updated = await this.db(tx).kitchenTicket.update({
      where: { id: ticketId },
      data: updateData,
    });

    const snapshot =
      typeof updated.snapshotData === "object"
        ? updated.snapshotData
        : JSON.parse(updated.snapshotData as string);

    return {
      ...updated,
      orderItems: snapshot.orderItems,
      tableLabels: updated.tableLabel,
    };
  }

  async updateOrderItemStatus(
    orderId: number,
    orderItemId: number,
    status: string,
    completedAt?: Date,
    actualMinutes?: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const ticket = await this.findByOrderId(orderId, tx);
    if (!ticket) return false;

    const orderItems = ticket.orderItems;
    const orderItem = orderItems.find(
      (item: any) => item.orderItemId === orderItemId
    );
    if (!orderItem) return false;

    let snapshot = KitchenMapper.parseSnapshotData(ticket.snapshotData);

    snapshot = KitchenMapper.updateOrderItemInSnapshot(snapshot, orderItemId, {
      status,
      completedAt,
      actualMinutes,
    });

    // Check if all items ready
    const allItemsReady = snapshot.orderItems.every(
      (item: any) => item.status === "READY" || item.status === "SERVED"
    );

    const ticketStatus =
      allItemsReady && ticket.status === "PREPARING" ? "READY" : ticket.status;

    await this.db(tx).kitchenTicket.update({
      where: { orderId },
      data: {
        status: ticketStatus,
        snapshotData: snapshot,
      },
    });

    return true;
  }

  async deleteByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    try {
      await this.db(tx).kitchenTicket.delete({
        where: { orderId },
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  // ==================== QUERY OPERATIONS ====================

  async findByStatus(
    status: string,
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    const whereClause: Prisma.KitchenTicketWhereInput = { status };

    // Add date filter
    if (dateFrom || dateTo) {
      whereClause.createdAt = {};
      if (dateFrom) whereClause.createdAt.gte = dateFrom;
      if (dateTo) whereClause.createdAt.lte = dateTo;
    }

    const tickets = await this.db(tx).kitchenTicket.findMany({
      where: whereClause,
      orderBy: { createdAt: "asc" },
    });

    return tickets.map((ticket) => {
      const snapshot =
        typeof ticket.snapshotData === "object"
          ? ticket.snapshotData
          : JSON.parse(ticket.snapshotData as string);

      return {
        ...ticket,
        orderItems: snapshot.orderItems,
        tableLabels: ticket.tableLabel,
      };
    });
  }

  async findActive(
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    const whereClause: Prisma.KitchenTicketWhereInput = {
      status: { in: ["PREPARING", "READY"] },
    };

    // Add date filter
    if (dateFrom || dateTo) {
      whereClause.createdAt = {};
      if (dateFrom) whereClause.createdAt.gte = dateFrom;
      if (dateTo) whereClause.createdAt.lte = dateTo;
    }

    const tickets = await this.db(tx).kitchenTicket.findMany({
      where: whereClause,
      orderBy: { createdAt: "asc" },
    });

    return tickets.map((ticket) => {
      const snapshot = KitchenMapper.parseSnapshotData(ticket.snapshotData);

      return {
        ...ticket,
        orderItems: snapshot.orderItems,
        tableLabels: ticket.tableLabel,
      };
    });
  }

  async findWithFilters(
    filters: KitchenTicketSearchFiltersDTO,
    page: number = 1,
    limit: number = 20,
    tx?: Prisma.TransactionClient
  ): Promise<{ data: any[]; total: number }> {
    let whereClause: Prisma.KitchenTicketWhereInput = {};

    if (filters.status) {
      whereClause.status = filters.status;
    }

    if (filters.dateFrom || filters.dateTo) {
      whereClause.createdAt = {};
      if (filters.dateFrom) whereClause.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) whereClause.createdAt.lte = filters.dateTo;
    }

    if (filters.tableIds && filters.tableIds.length > 0) {
      whereClause.order = {
        orderTables: {
          some: {
            tableId: { in: filters.tableIds },
          },
        },
      };
    }

    const offset = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      this.db(tx).kitchenTicket.findMany({
        where: whereClause,
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            include: {
              orderTables: {
                include: {
                  table: {
                    select: { id: true, label: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.db(tx).kitchenTicket.count({ where: whereClause }),
    ]);

    const data = tickets.map((ticket) => {
      const snapshot =
        typeof ticket.snapshotData === "object"
          ? ticket.snapshotData
          : JSON.parse(ticket.snapshotData as string);

      const tableLabels =
        ticket.order?.orderTables?.map((ot) => ot.table.label) ?? [];

      return {
        ...ticket,
        orderItems: snapshot.orderItems,
        tableLabels,
      };
    });

    return { data, total };
  }

  // ==================== ANALYTICS OPERATIONS ====================

  async getQueueStats(tx?: Prisma.TransactionClient): Promise<{
    preparingCount: number;
    readyCount: number;
    totalActive: number;
    averageItemsPerTicket: number;
  }> {
    const [preparingCount, readyCount, activeTickets] = await Promise.all([
      this.db(tx).kitchenTicket.count({ where: { status: "PREPARING" } }),
      this.db(tx).kitchenTicket.count({ where: { status: "READY" } }),
      this.db(tx).kitchenTicket.findMany({
        where: { status: { in: ["PREPARING", "READY"] } },
        select: { snapshotData: true },
      }),
    ]);

    const totalItems = activeTickets.reduce((sum, ticket) => {
      const snapshot =
        typeof ticket.snapshotData === "object"
          ? ticket.snapshotData
          : JSON.parse(ticket.snapshotData as string);
      return sum + snapshot.orderItems.length;
    }, 0);

    const totalActive = preparingCount + readyCount;

    return {
      preparingCount,
      readyCount,
      totalActive,
      averageItemsPerTicket:
        totalActive > 0 ? Math.round(totalItems / totalActive) : 0,
    };
  }

  async getCompletionStats(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalCompleted: number;
    averageCompletionTime: number;
    onTimePercentage: number;
  }> {
    const completedTickets = await this.db(tx).kitchenTicket.findMany({
      where: {
        status: "SERVED",
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      select: {
        createdAt: true,
        updatedAt: true,
        snapshotData: true,
      },
    });

    if (completedTickets.length === 0) {
      return {
        totalCompleted: 0,
        averageCompletionTime: 0,
        onTimePercentage: 0,
      };
    }

    // Calculate completion times
    const completionTimes = completedTickets.map((ticket) => {
      const diffMs = ticket.updatedAt.getTime() - ticket.createdAt.getTime();
      return diffMs / (1000 * 60); // Convert to minutes
    });

    const averageCompletionTime =
      completionTimes.reduce((sum, time) => sum + time, 0) /
      completionTimes.length;

    // Calculate on-time percentage
    let totalItems = 0;
    let onTimeItems = 0;

    completedTickets.forEach((ticket) => {
      const snapshot =
        typeof ticket.snapshotData === "object"
          ? ticket.snapshotData
          : JSON.parse(ticket.snapshotData as string);

      snapshot.orderItems.forEach((item: any) => {
        if (item.actualMinutes && item.estimatedMinutes) {
          totalItems++;
          if (item.actualMinutes <= item.estimatedMinutes) {
            onTimeItems++;
          }
        }
      });
    });

    const onTimePercentage =
      totalItems > 0 ? (onTimeItems / totalItems) * 100 : 0;

    return {
      totalCompleted: completedTickets.length,
      averageCompletionTime: Math.round(averageCompletionTime),
      onTimePercentage: Math.round(onTimePercentage),
    };
  }

  // ==================== UTILITY OPERATIONS ====================

  generateTicketId(orderId: number): string {
    const timestamp = Date.now();
    return `TICKET_${orderId}_${timestamp}`;
  }

  async existsForOrder(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).kitchenTicket.count({
      where: { orderId },
    });
    return count > 0;
  }

  // ==================== MAINTENANCE OPERATIONS ====================

  async cleanup(tx?: Prisma.TransactionClient): Promise<{
    removedCount: number;
    oldestRemoved: Date | null;
  }> {
    // Remove old served tickets (older than 2 hours)
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    const oldTickets = await this.db(tx).kitchenTicket.findMany({
      where: {
        status: "SERVED",
        createdAt: { lt: twoHoursAgo },
      },
      select: { id: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    if (oldTickets.length === 0) {
      return {
        removedCount: 0,
        oldestRemoved: null,
      };
    }

    const ticketIds = oldTickets.map((ticket) => ticket.id);
    const deletedResult = await this.db(tx).kitchenTicket.deleteMany({
      where: { id: { in: ticketIds } },
    });

    return {
      removedCount: deletedResult.count,
      oldestRemoved: oldTickets[0].createdAt,
    };
  }

  async getTicketsByTable(
    tx?: Prisma.TransactionClient
  ): Promise<Map<number, any[]>> {
    const tickets = await this.db(tx).kitchenTicket.findMany({
      include: {
        order: {
          include: {
            orderTables: {
              include: {
                table: {
                  select: { id: true, label: true },
                },
              },
            },
          },
        },
      },
    });

    const ticketsByTable = new Map<number, any[]>();

    for (const ticket of tickets) {
      const snapshot = KitchenMapper.parseSnapshotData(ticket.snapshotData);

      const relatedTables =
        ticket.order?.orderTables?.map((ot) => ot.table) ?? [];

      // Lewati tiket tanpa meja terhubung (harusnya nggak ada di sistem multi-table)
      if (relatedTables.length === 0) continue;

      for (const table of relatedTables) {
        if (!ticketsByTable.has(table.id)) {
          ticketsByTable.set(table.id, []);
        }

        ticketsByTable.get(table.id)!.push({
          ...ticket,
          orderItems: snapshot.orderItems,
          tableLabels: relatedTables.map((t) => t.label),
        });
      }
    }

    return ticketsByTable;
  }
}
