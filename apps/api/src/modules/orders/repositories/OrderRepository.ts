import { inject, injectable } from "tsyringe";
import {
  Order,
  OrderStatus,
  Prisma,
} from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import { CreateOrderDTO, OrderSearchFiltersDTO } from "../dtos/OrderDTOs";

type OrderWithTables = Prisma.OrderGetPayload<{
  include: {
    orderTables: {
      include: {
        table: {
          select: {
            id: true;
            label: true;
          };
        };
      };
    };
  };
}>;

@injectable()
export class OrderRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  /**
   * Create order dengan HANYA order domain data
   * Foreign keys stored, tapi detail data diambil melalui service calls
   */
  async create(
    data: CreateOrderDTO & { totalAmount: number },
    tx?: Prisma.TransactionClient
  ): Promise<Order> {
    const orderData: Prisma.OrderCreateInput = {
      source: data.source,
      customerName: data.customerName || undefined,
      customerPhone: data.customerPhone || undefined,
      notes: data.notes || undefined,
      totalAmount: data.totalAmount,
      status: "PENDING",
      createdByStaffId: data.createdByStaffId || undefined,
    };

    return await this.db(tx).order.create({
      data: {
        ...orderData,
        ...(data.guestSessionId ? { guestSessionId: data.guestSessionId } : {}),
        ...(data.source === "RESERVATION" && data.reservationId
          ? { reservation: { connect: { id: data.reservationId } } }
          : {}),
      },
    });
  }

  /**
   * Find order by ID - ORDER DOMAIN ONLY
   * Service layer akan coordinate untuk mendapatkan related data
   */
  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<OrderWithTables | null> {
    return await this.db(tx).order.findUnique({
      where: { id },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
    });
  }

  /**
   * assign table ke order
   */
  async assignTables(
    orderId: number,
    tableIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    await this.db(tx).orderTable.createMany({
      data: tableIds.map((tableId) => ({
        orderId,
        tableId,
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Update order dengan order domain fields only
   */
  async update(
    id: number,
    data: Partial<{
      customerName: string;
      customerPhone: string;
      notes: string;
      totalAmount: number;
      status: OrderStatus;
      printedAt: Date;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<Order> {
    return await this.db(tx).order.update({
      where: { id },
      data,
    });
  }

  /**
   * Update order status dengan tracking
   */
  async updateStatus(
    id: number,
    status: OrderStatus,
    tx?: Prisma.TransactionClient
  ): Promise<Order> {
    return await this.db(tx).order.update({
      where: { id },
      data: { status },
      include: {
        orderTables: { select: { tableId: true } },
      },
    });
  }

  // ==================== QUERY METHODS ====================

  /**
   * Find orders dengan filtering - HANYA order domain fields
   * Cross-module filtering akan dilakukan di service layer
   */
  async findWithFilters(
    filters: OrderSearchFiltersDTO,
    page: number = 1,
    limit: number = 20,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.OrderWhereInput = {};

    // HANYA filter order domain fields
    if (filters.status) {
      whereClause.status = filters.status;
    }

    if (filters.source) {
      whereClause.source = filters.source;
    }

    if (filters.tableId) {
      whereClause.orderTables = {
        some: {
          tableId: filters.tableId,
        },
      };
    }

    if (filters.dateFrom || filters.dateTo) {
      whereClause.createdAt = {};
      if (filters.dateFrom) whereClause.createdAt.gte = filters.dateFrom;
      if (filters.dateTo) whereClause.createdAt.lte = filters.dateTo;
    }

    if (filters.customerName) {
      whereClause.customerName = {
        contains: filters.customerName,
        mode: "insensitive",
      };
    }

    if (filters.customerPhone) {
      whereClause.customerPhone = {
        contains: filters.customerPhone,
        mode: "insensitive",
      };
    }

    if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
      whereClause.totalAmount = {};
      if (filters.minAmount !== undefined) {
        whereClause.totalAmount.gte = filters.minAmount;
      }
      if (filters.maxAmount !== undefined) {
        whereClause.totalAmount.lte = filters.maxAmount;
      }
    }

    if (filters.createdByStaffId) {
      whereClause.createdByStaffId = filters.createdByStaffId;
    }

    const [orders, total] = await Promise.all([
      this.db(tx).order.findMany({
        where: whereClause,
        include: {
          orderTables: {
            include: {
              table: {
                select: {
                  id: true,
                  label: true,
                },
              },
            },
          },
        },
        skip: offset,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.db(tx).order.count({
        where: whereClause,
      }),
    ]);

    return { data: orders, total };
  }

  /**
   * Find orders by table ID - untuk table module integration
   */
  async findByTableId(
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<Order[]> {
    return await this.db(tx).order.findMany({
      where: {
        orderTables: {
          some: {
            tableId: tableId,
          },
        },
      },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Find orders by reservation ID - untuk reservation module integration
   */
  async findByReservationId(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<Order[]> {
    return await this.db(tx).order.findMany({
      where: { reservationId },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Find orders by status - untuk kitchen module integration
   */
  async findByStatus(
    status: OrderStatus,
    limit?: number,
    tx?: Prisma.TransactionClient
  ): Promise<Order[]> {
    return await this.db(tx).order.findMany({
      where: { status },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
      ...(limit && { take: limit }),
    });
  }

  /**
   * Find orders by date range - untuk analytics
   */
  async findByDateRange(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<Order[]> {
    return await this.db(tx).order.findMany({
      where: {
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findServedOrdersByTableIds(
    tableIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<OrderWithTables[]> {
    if (!tableIds?.length) return [];

    return await this.db(tx).order.findMany({
      where: {
        orderTables: {
          some: {
            tableId: { in: tableIds },
          },
        },
        status: OrderStatus.SERVED,
      },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });
  }

  async findActiveOrdersLinkedToTables(
    tableIds: number[],
    tx?: Prisma.TransactionClient
  ) {
    return this.db(tx).order.findMany({
      where: {
        status: { in: ["PREPARING", "READY", "SERVED"] },
        reservation: {
          reservationTables: {
            some: { tableId: { in: tableIds } },
          },
        },
      },
      include: {
        reservation: {
          include: {
            reservationTables: {
              select: {
                table: { select: { id: true, label: true, status: true } },
              },
            },
          },
        },
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
    });
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  /**
   * Count orders by status
   */
  async countByStatus(
    status: OrderStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).order.count({
      where: { status },
    });
  }

  /**
   * Calculate total amount untuk order dari order items
   * Akan digunakan dalam order creation process
   */
  async calculateOrderTotal(
    orderItems: Array<{
      menuItemId: number;
      qty: number;
      unitPrice: number;
    }>
  ): Promise<number> {
    return orderItems.reduce((total, item) => {
      return total + item.qty * item.unitPrice;
    }, 0);
  }

  /**
   * Find recent orders untuk customer - support QR scan repeat orders
   */
  async findRecentOrdersByTable(
    tableId: number,
    limit: number = 5,
    tx?: Prisma.TransactionClient
  ): Promise<Order[]> {
    return await this.db(tx).order.findMany({
      where: {
        orderTables: {
          some: {
            tableId: tableId,
          },
        },
        status: { in: ["SERVED", "READY"] },
      },
      include: {
        orderTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  /**
   * Get order count untuk specific time period - untuk analytics basic
   */
  async getOrderCountByPeriod(
    dateFrom: Date,
    dateTo: Date,
    status?: OrderStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    let whereClause: Prisma.OrderWhereInput = {
      createdAt: {
        gte: dateFrom,
        lte: dateTo,
      },
    };

    if (status) {
      whereClause.status = status;
    }

    return await this.db(tx).order.count({
      where: whereClause,
    });
  }

  /**
   * Get order statistics untuk analytics
   */
  async getOrderStatistics(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
    ordersBySource: { qrScan: number; reservation: number; walkIn: number };
    ordersByStatus: Record<OrderStatus, number>;
  }> {
    const orders = await this.findByDateRange(dateFrom, dateTo, tx);

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce(
      (sum, order) => sum + Number(order.totalAmount),
      0
    );
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const ordersBySource = {
      qrScan: orders.filter((o) => o.source === "QR_SCAN").length,
      reservation: orders.filter((o) => o.source === "RESERVATION").length,
      walkIn: orders.filter((o) => o.source === "WALK_IN").length,
    };

    const ordersByStatus = {
      PENDING: orders.filter((o) => o.status === "PENDING").length,
      PREPARING: orders.filter((o) => o.status === "PREPARING").length,
      READY: orders.filter((o) => o.status === "READY").length,
      SERVED: orders.filter((o) => o.status === "SERVED").length,
      CANCELED: orders.filter((o) => o.status === "CANCELED").length,
    } as Record<OrderStatus, number>;

    return {
      totalOrders,
      totalRevenue,
      averageOrderValue,
      ordersBySource,
      ordersByStatus,
    };
  }

  /**
   * Check if table has active orders - untuk table module integration
   */
  async hasActiveOrdersForTable(
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const activeStatuses: OrderStatus[] = ["PENDING", "PREPARING", "READY"];

    const count = await this.db(tx).order.count({
      where: {
        orderTables: {
          some: {
            tableId: tableId,
          },
        },
        status: { in: activeStatuses },
      },
    });

    return count > 0;
  }

  /**
   * Check if reservation has orders - untuk reservation module integration
   */
  async hasOrdersForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).order.count({
      where: { reservationId },
    });

    return count > 0;
  }
}
