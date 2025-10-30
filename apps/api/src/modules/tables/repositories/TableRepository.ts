import { inject, injectable } from "tsyringe";
import { CreateTableDTO } from "../dtos/TableDTOs";
import {
  CafeTable,
  Prisma,
  TableStatus,
} from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";

@injectable()
export class TableRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: CreateTableDTO,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable> {
    return await this.db(tx).cafeTable.create({
      data: {
        label: data.label,
        seats: data.seats || 2,
        status: data.status,
      },
      include: {
        qrcode: true,
      },
    });
  }

  async update(
    tableId: number,
    data: Partial<CreateTableDTO>,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable> {
    return await this.db(tx).cafeTable.update({
      where: { id: tableId },
      data: {
        ...(data.label && { label: data.label }),
        ...(data.seats && { seats: data.seats }),
        ...(data.status && { status: data.status }),
      },
      include: { qrcode: true },
    });
  }

  async delete(
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable> {
    return await this.db(tx).cafeTable.update({
      where: { id: tableId },
      data: { status: TableStatus.MAINTENANCE },
      include: { qrcode: true },
    });
  }

  // ==================== QUERYING & DISCOVERY ====================

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable | null> {
    return await this.db(tx).cafeTable.findUnique({
      where: { id },
      include: {
        qrcode: true,

        // Dine-in orders (via tableId)
        orderTables: {
          where: {
            order: {
              status: {
                notIn: ["COMPLETED", "CANCELED"],
              },
            },
          },
          include: {
            order: {
              include: {
                orderItems: {
                  select: { id: true },
                },
              },
            },
          },
        },

        // Reservation info dengan orders
        reservation: {
          include: {
            reservation: {
              include: {
                // Get reservation orders here!
                order: {
                  where: {
                    status: {
                      notIn: ["COMPLETED", "CANCELED"],
                    },
                  },
                  include: {
                    orderItems: {
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async findManyByIds(
    ids: number[],
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable[]> {
    return await this.db(tx).cafeTable.findMany({
      where: { id: { in: ids } },
      include: {
        qrcode: true,

        // Dine-in orders
        orderTables: {
          where: {
            order: {
              status: {
                notIn: ["COMPLETED", "CANCELED"],
              },
            },
          },
          include: {
            order: {
              include: {
                orderItems: {
                  select: { id: true },
                },
              },
            },
          },
        },

        // Reservation orders
        reservation: {
          include: {
            reservation: {
              include: {
                order: {
                  where: {
                    status: {
                      notIn: ["COMPLETED", "CANCELED"],
                    },
                  },
                  include: {
                    orderItems: {
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async findByLabel(
    label: string,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable | null> {
    return await this.db(tx).cafeTable.findUnique({
      where: { label },
      include: {
        qrcode: true,
      },
    });
  }

  async findByQrCode(
    qrCode: string,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable | null> {
    return await this.db(tx).cafeTable.findFirst({
      where: {
        qrcode: { code: qrCode },
      },
      include: {
        qrcode: true,
        orderTables: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            order: true,
          },
        },
      },
    });
  }

  async findAll(
    status?: string,
    page: number = 1,
    limit: number = 10,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.CafeTableWhereInput = {};
    if (status) {
      whereClause.status = status as TableStatus;
    }

    const [tables, total] = await Promise.all([
      this.db(tx).cafeTable.findMany({
        where: whereClause,
        include: {
          qrcode: true,

          // Dine-in orders
          orderTables: {
            where: {
              order: {
                status: {
                  notIn: ["COMPLETED", "CANCELED"],
                },
              },
            },
            include: {
              order: {
                include: {
                  orderItems: { select: { id: true } },
                },
              },
            },
          },

          // Reservation orders
          reservation: {
            include: {
              reservation: {
                include: {
                  order: {
                    where: {
                      status: { notIn: ["COMPLETED", "CANCELED"] },
                    },
                    include: {
                      orderItems: { select: { id: true } },
                    },
                  },
                },
              },
            },
          },

          guestSession: {
            where: {
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              activeOrderId: null,
            },
            orderBy: { lockedAt: "desc" },
            take: 1,
          },
        },

        skip: offset,
        take: limit,
        orderBy: [{ label: "asc" }, { createdAt: "desc" }],
      }),

      this.db(tx).cafeTable.count({ where: whereClause }),
    ]);

    return { data: tables, total };
  }

  async findAvailableTables(
    seats?: number,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable[]> {
    let whereClause: Prisma.CafeTableWhereInput = {};

    if (seats) {
      whereClause.seats = { gte: seats };
    }

    return await this.db(tx).cafeTable.findMany({
      where: whereClause,
      include: { qrcode: true },
      orderBy: [{ seats: "asc" }, { label: "asc" }],
    });
  }

  async findByStatus(
    status: TableStatus,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable[]> {
    return await this.db(tx).cafeTable.findMany({
      where: { status },
      include: { qrcode: true },
      orderBy: { label: "asc" },
    });
  }

  // ==================== STATUS MANAGEMENT ====================

  async updateStatus(
    tableId: number,
    status: TableStatus,
    tx?: Prisma.TransactionClient
  ): Promise<CafeTable> {
    return await this.db(tx).cafeTable.update({
      where: { id: tableId },
      data: { status },
      include: { qrcode: true },
    });
  }

  async batchUpdateStatus(
    tableIds: number[],
    status: TableStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).cafeTable.updateMany({
      where: { id: { in: tableIds } },
      data: { status },
    });

    return result.count;
  }

  // ==================== METRICS & ANALYTICS ====================

  async countByStatus(
    status: TableStatus,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).cafeTable.count({
      where: { status },
    });
  }

  async getCapacityMetrics(tx?: Prisma.TransactionClient): Promise<{
    total: number;
    available: number;
    occupied: number;
    reserved: number;
    maintenance: number;
  }> {
    const [total, available, occupied, reserved, maintenance] =
      await Promise.all([
        this.db(tx).cafeTable.count(),
        this.countByStatus("AVAILABLE", tx),
        this.countByStatus("OCCUPIED", tx),
        this.countByStatus("RESERVED", tx),
        this.countByStatus("MAINTENANCE", tx),
      ]);

    return { total, available, occupied, reserved, maintenance };
  }
}
