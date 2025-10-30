import { inject, injectable } from "tsyringe";
import {
  OrderItem,
  OrderItemStatus,
  Prisma,
} from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import { CreateOrderItemDTO } from "../dtos/OrderDTOs";

@injectable()
export class OrderItemRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  /**
   * Create order item dengan HANYA order item domain data
   * MenuItemId stored as foreign key, detail menu data diambil via service
   */
  async create(
    orderId: number,
    data: CreateOrderItemDTO & { unitPrice: number; totalPrice: number },
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem> {
    return await this.db(tx).orderItem.create({
      data: {
        orderId,
        menuItemId: data.menuItemId,
        qty: data.qty,
        unitPrice: data.unitPrice,
        totalPrice: data.totalPrice,
        status: "PENDING",
        note: data.note || undefined,
      },
      // NO INCLUDES - maintain domain boundaries
    });
  }

  /**
   * Batch create order items untuk efficient order creation
   */
  async batchCreate(
    orderId: number,
    items: Array<
      CreateOrderItemDTO & { unitPrice: number; totalPrice: number }
    >,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem[]> {
    const orderItems = items.map((item) => ({
      orderId,
      menuItemId: item.menuItemId,
      qty: item.qty,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      status: "PENDING" as OrderItemStatus,
      note: item.note || undefined,
    }));

    // Create items dalam single operation untuk performance
    await this.db(tx).orderItem.createMany({
      data: orderItems,
    });

    // Return created items untuk further processing
    return await this.db(tx).orderItem.findMany({
      where: { orderId },
      orderBy: { id: "asc" },
    });
  }

  /**
   * Find order item by ID - ORDER ITEM DOMAIN ONLY
   */
  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem | null> {
    return await this.db(tx).orderItem.findUnique({
      where: { id },
      // NO INCLUDES - service layer handles menu data
    });
  }

  /**
   * Update order item dengan order item domain fields only
   */
  async update(
    id: number,
    data: Partial<{
      qty: number;
      unitPrice: number;
      totalPrice: number;
      status: OrderItemStatus;
      assignedStaffId: number;
      note: string;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem> {
    return await this.db(tx).orderItem.update({
      where: { id },
      data,
    });
  }

  /**
   * Update order item status dengan tracking
   */
  async updateStatus(
    id: number,
    status: OrderItemStatus,
    assignedStaffId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem> {
    return await this.db(tx).orderItem.update({
      where: { id },
      data: {
        status,
        ...(assignedStaffId && { assignedStaffId }),
      },
    });
  }

  /**
   * Batch update order item status untuk kitchen operations
   */
  async batchUpdateStatus(
    itemIds: number[],
    status: OrderItemStatus,
    assignedStaffId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).orderItem.updateMany({
      where: { id: { in: itemIds } },
      data: {
        status,
        ...(assignedStaffId && { assignedStaffId }),
      },
    });

    return result.count;
  }

  // ==================== QUERY METHODS ====================

  /**
   * Find order items by order ID
   */
  async findByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem[]> {
    return await this.db(tx).orderItem.findMany({
      where: { orderId },
      include: {
        menuItem: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { id: "asc" },
    });
  }
  /**
   * Find order items by status - untuk kitchen workflow
   */
  async findByStatus(
    status: OrderItemStatus,
    limit?: number,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem[]> {
    return await this.db(tx).orderItem.findMany({
      where: { status },
      orderBy: { createdAt: "asc" },
      ...(limit && { take: limit }),
    });
  }

  /**
   * Find order items by menu item ID - untuk menu popularity tracking
   */
  async findByMenuItemId(
    menuItemId: number,
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem[]> {
    let whereClause: Prisma.OrderItemWhereInput = { menuItemId };

    if (dateFrom || dateTo) {
      whereClause.createdAt = {};
      if (dateFrom) whereClause.createdAt.gte = dateFrom;
      if (dateTo) whereClause.createdAt.lte = dateTo;
    }

    return await this.db(tx).orderItem.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Find order items by assigned staff - untuk staff performance tracking
   */
  async findByAssignedStaff(
    staffId: number,
    status?: OrderItemStatus,
    tx?: Prisma.TransactionClient
  ): Promise<OrderItem[]> {
    let whereClause: Prisma.OrderItemWhereInput = { assignedStaffId: staffId };

    if (status) {
      whereClause.status = status;
    }

    return await this.db(tx).orderItem.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
    });
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  /**
   * Count order items by status
   */
  async countByStatus(
    status: OrderItemStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).orderItem.count({
      where: { status },
    });
  }

  /**
   * Count pending order items untuk kitchen capacity planning
   */
  async countPendingItems(tx?: Prisma.TransactionClient): Promise<number> {
    const pendingStatuses: OrderItemStatus[] = ["PENDING", "PREPARING"];

    return await this.db(tx).orderItem.count({
      where: { status: { in: pendingStatuses } },
    });
  }

  /**
   * Get order item aggregation data untuk menu module consumption
   * Hanya provide raw order data, menu module yang handle popularity calculation
   */
  async getOrderItemAggregation(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<
    Array<{
      menuItemId: number;
      totalOrdered: number;
      totalRevenue: number;
    }>
  > {
    const result = await this.db(tx).orderItem.groupBy({
      by: ["menuItemId"],
      where: {
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
        // Only count completed orders
        status: { in: ["READY", "SERVED"] },
      },
      _sum: {
        qty: true,
        totalPrice: true,
      },
      orderBy: {
        _sum: {
          qty: "desc",
        },
      },
    });

    return result.map((item) => ({
      menuItemId: item.menuItemId,
      totalOrdered: item._sum.qty || 0,
      totalRevenue: Number(item._sum.totalPrice) || 0,
    }));
  }

  /**
   * Get average preparation time per menu item
   */
  async getAveragePreparationTime(
    menuItemId?: number,
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<
    Array<{
      menuItemId: number;
      averageMinutes: number;
      totalCompleted: number;
    }>
  > {
    // This would require additional timestamp fields untuk accurate calculation
    // For now, return placeholder structure untuk future implementation

    let whereClause: Prisma.OrderItemWhereInput = {
      status: "SERVED", // Only completed items
    };

    if (menuItemId) {
      whereClause.menuItemId = menuItemId;
    }

    if (dateFrom || dateTo) {
      whereClause.createdAt = {};
      if (dateFrom) whereClause.createdAt.gte = dateFrom;
      if (dateTo) whereClause.createdAt.lte = dateTo;
    }

    const items = await this.db(tx).orderItem.findMany({
      where: whereClause,
      select: {
        menuItemId: true,
        createdAt: true,
        // FUTURE: Add preparationStartedAt, preparationCompletedAt fields
      },
    });

    // Group by menuItemId dan calculate averages
    const grouped = items.reduce((acc, item) => {
      if (!acc[item.menuItemId]) {
        acc[item.menuItemId] = [];
      }
      acc[item.menuItemId].push(item);
      return acc;
    }, {} as Record<number, typeof items>);

    return Object.entries(grouped).map(([menuItemId, items]) => ({
      menuItemId: parseInt(menuItemId),
      averageMinutes: 15, // Placeholder - calculate from actual timestamps
      totalCompleted: items.length,
    }));
  }

  /**
   * Check if menu item has pending orders - untuk menu module integration
   */
  async hasPendingOrdersForMenuItem(
    menuItemId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const pendingStatuses: OrderItemStatus[] = ["PENDING", "PREPARING"];

    const count = await this.db(tx).orderItem.count({
      where: {
        menuItemId,
        status: { in: pendingStatuses },
      },
    });

    return count > 0;
  }

  /**
   * Get staff workload untuk kitchen management
   */
  async getStaffWorkload(
    staffId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<
    Array<{
      staffId: number;
      pendingItems: number;
      preparingItems: number;
      completedToday: number;
    }>
  > {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let whereClause: Prisma.OrderItemWhereInput = {
      assignedStaffId: { not: null },
    };

    if (staffId) {
      whereClause.assignedStaffId = staffId;
    }

    const items = await this.db(tx).orderItem.findMany({
      where: whereClause,
      select: {
        assignedStaffId: true,
        status: true,
        createdAt: true,
      },
    });

    // Group by staff dan calculate workload
    const grouped = items.reduce((acc, item) => {
      const staffId = item.assignedStaffId!;
      if (!acc[staffId]) {
        acc[staffId] = {
          staffId,
          pendingItems: 0,
          preparingItems: 0,
          completedToday: 0,
        };
      }

      if (item.status === "PENDING") acc[staffId].pendingItems++;
      if (item.status === "PREPARING") acc[staffId].preparingItems++;
      if (
        (item.status === "READY" || item.status === "SERVED") &&
        item.createdAt >= today &&
        item.createdAt < tomorrow
      ) {
        acc[staffId].completedToday++;
      }

      return acc;
    }, {} as Record<number, any>);

    return Object.values(grouped);
  }
}
