import { inject, injectable } from "tsyringe";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import {
  CreateReservationDTO,
  ReservationSearchFiltersDTO,
} from "../dtos/ReservationDTOs";
import { Reservation, Prisma } from "../../../../prisma/generated/prisma";

@injectable()
export class ReservationRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  async create(
    data: CreateReservationDTO,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation> {
    return await this.db(tx).reservation.create({
      data: {
        name: data.name,
        phone: data.phone || undefined,
        email: data.email || undefined,
        dateFrom: data.dateFrom,
        dateTo: data.dateTo || undefined,
        personCount: data.personCount,
        notes: data.notes || undefined,
        status: "PENDING",
        reservedByIp: data.reservedByIp || undefined,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation | null> {
    return await this.db(tx).reservation.findUnique({
      where: { id },
    });
  }

  async findByIdWithTables(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).reservation.findUnique({
      where: { id },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
        order: true,
        payment: true,
      },
    });
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      phone: string;
      email: string;
      dateFrom: Date;
      dateTo: Date;
      personCount: number;
      notes: string;
      status: string;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation> {
    return await this.db(tx).reservation.update({
      where: { id },
      data,
    });
  }

  async updateStatus(
    id: number,
    status: string,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation> {
    return await this.db(tx).reservation.update({
      where: { id },
      data: { status },
    });
  }

  async delete(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation> {
    return await this.db(tx).reservation.update({
      where: { id },
      data: { status: "CANCELED" },
    });
  }

  // ==================== QUERY METHODS ====================

  async findWithFilters(
    filters: ReservationSearchFiltersDTO,
    page: number = 1,
    limit: number = 20,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.ReservationWhereInput = {};

    if (filters.status) {
      whereClause.status = filters.status;
    }

    if (filters.dateFrom || filters.dateTo) {
      whereClause.dateFrom = {};
      if (filters.dateFrom) whereClause.dateFrom.gte = filters.dateFrom;
      if (filters.dateTo) whereClause.dateFrom.lte = filters.dateTo;
    }

    if (filters.customerName) {
      whereClause.name = {
        contains: filters.customerName,
        mode: "insensitive",
      };
    }

    if (filters.customerPhone) {
      whereClause.phone = {
        contains: filters.customerPhone,
        mode: "insensitive",
      };
    }

    if (filters.customerEmail) {
      whereClause.email = {
        contains: filters.customerEmail,
        mode: "insensitive",
      };
    }

    if (filters.personCount) {
      whereClause.personCount = filters.personCount;
    }

    if (filters.tableId) {
      whereClause.reservationTables = {
        some: {
          tableId: filters.tableId,
        },
      };
    }

    const [reservations, total] = await Promise.all([
      this.db(tx).reservation.findMany({
        where: whereClause,
        include: {
          reservationTables: {
            include: {
              table: true,
            },
          },
          order: true,
          payment: true,
        },
        skip: offset,
        take: limit,
        orderBy: { dateFrom: "asc" },
      }),
      this.db(tx).reservation.count({
        where: whereClause,
      }),
    ]);

    return { data: reservations, total };
  }

  async findByStatus(
    status: string,
    limit?: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).reservation.findMany({
      where: { status },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
      },
      orderBy: { dateFrom: "asc" },
      ...(limit && { take: limit }),
    });
  }

  async findByDateRange(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).reservation.findMany({
      where: {
        dateFrom: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
      },
      orderBy: { dateFrom: "asc" },
    });
  }

  async findConflictingReservations(
    dateFrom: Date,
    dateTo: Date,
    tableIds: number[],
    excludeReservationId?: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    let whereClause: Prisma.ReservationWhereInput = {
      status: { in: ["CONFIRMED", "PENDING", "ARRIVED"] },
      reservationTables: {
        some: {
          tableId: { in: tableIds },
        },
      },
      OR: [
        {
          dateFrom: { lte: dateTo },
          dateTo: { gte: dateFrom },
        },
        {
          dateFrom: { lte: dateTo },
          dateTo: null,
        },
      ],
    };

    if (excludeReservationId) {
      whereClause.id = { not: excludeReservationId };
    }

    return await this.db(tx).reservation.findMany({
      where: whereClause,
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
      },
    });
  }

  // ==================== TABLE ASSIGNMENT OPERATIONS ====================

  async assignTables(
    reservationId: number,
    tableAssignments: Array<{
      tableId: number;
      extraSeats?: number;
    }>,
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    // Remove existing assignments
    await this.db(tx).reservationTable.deleteMany({
      where: { reservationId },
    });

    // Add new assignments
    if (tableAssignments.length > 0) {
      await this.db(tx).reservationTable.createMany({
        data: tableAssignments.map((assignment) => ({
          reservationId,
          tableId: assignment.tableId,
          extraSeats: assignment.extraSeats || undefined,
        })),
      });
    }
  }

  async getTableAssignments(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).reservationTable.findMany({
      where: { reservationId },
      include: {
        table: true,
      },
    });
  }

  async removeTableAssignments(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).reservationTable.deleteMany({
      where: { reservationId },
    });
    return result.count;
  }

  async findReservationsByTableId(
    tableId: number,
    dateFrom?: Date,
    dateTo?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    let whereClause: any = {
      reservationTables: {
        some: {
          tableId,
        },
      },
      status: { in: ["CONFIRMED", "PENDING", "ARRIVED"] },
    };

    if (dateFrom || dateTo) {
      whereClause.dateFrom = {};
      if (dateFrom) whereClause.dateFrom.gte = dateFrom;
      if (dateTo) whereClause.dateFrom.lte = dateTo;
    }

    return await this.db(tx).reservation.findMany({
      where: whereClause,
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
      },
      orderBy: { dateFrom: "asc" },
    });
  }

  async findActiveReservationByTableIds(
    tableIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).reservation.findFirst({
      where: {
        reservationTables: {
          some: {
            tableId: { in: tableIds },
          },
        },
        status: { in: ["CONFIRMED", "ARRIVED"] },
      },
      include: {
        reservationTables: {
          include: {
            table: {
              select: {
                id: true,
                label: true,
                status: true,
              },
            },
          },
        },
        order: true,
        payment: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  async countByStatus(
    status: string,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).reservation.count({
      where: { status },
    });
  }

  async findExpiredPendingReservations(
    expiredBefore: Date,
    tx?: Prisma.TransactionClient
  ): Promise<Reservation[]> {
    return await this.db(tx).reservation.findMany({
      where: {
        status: "PENDING",
        createdAt: { lt: expiredBefore },
      },
    });
  }

  async findUpcomingReservations(
    fromDate: Date,
    toDate: Date,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).reservation.findMany({
      where: {
        status: { in: ["CONFIRMED", "ARRIVED"] },
        dateFrom: {
          gte: fromDate,
          lte: toDate,
        },
      },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
        order: true,
      },
      orderBy: { dateFrom: "asc" },
    });
  }

  async hasOrderForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).order.count({
      where: { reservationId },
    });
    return count > 0;
  }

  async hasPaymentForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const count = await this.db(tx).payment.count({
      where: { reservationId },
    });
    return count > 0;
  }

  async getOrderForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).order.findFirst({
      where: { reservationId },
    });
  }

  async findByOrderId(
    orderId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).reservation.findFirst({
      where: { order: { id: orderId } },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
        order: true,
        payment: true,
      },
    });
  }

  async getPaymentForReservation(
    reservationId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).payment.findFirst({
      where: { reservationId },
    });
  }

  // ==================== ANALYTICS QUERIES ====================

  async getReservationStatistics(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalReservations: number;
    confirmedReservations: number;
    canceledReservations: number;
    pendingReservations: number;
    arrivedReservations: number;
    totalGuests: number;
    averagePartySize: number;
  }> {
    const reservations = await this.db(tx).reservation.findMany({
      where: {
        createdAt: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      select: {
        status: true,
        personCount: true,
      },
    });

    const totalReservations = reservations.length;
    const confirmedReservations = reservations.filter(
      (r) => r.status === "CONFIRMED"
    ).length;
    const canceledReservations = reservations.filter(
      (r) => r.status === "CANCELED"
    ).length;
    const pendingReservations = reservations.filter(
      (r) => r.status === "PENDING"
    ).length;
    const arrivedReservations = reservations.filter(
      (r) => r.status === "ARRIVED"
    ).length;

    const totalGuests = reservations.reduce((sum, r) => sum + r.personCount, 0);
    const averagePartySize =
      totalReservations > 0 ? totalGuests / totalReservations : 0;

    return {
      totalReservations,
      confirmedReservations,
      canceledReservations,
      pendingReservations,
      arrivedReservations,
      totalGuests,
      averagePartySize: Math.round(averagePartySize * 10) / 10,
    };
  }

  async getPopularTimeSlots(
    dateFrom: Date,
    dateTo: Date,
    tx?: Prisma.TransactionClient
  ): Promise<Array<{ hour: number; count: number }>> {
    const reservations = await this.db(tx).reservation.findMany({
      where: {
        status: { in: ["CONFIRMED", "ARRIVED"] },
        dateFrom: {
          gte: dateFrom,
          lte: dateTo,
        },
      },
      select: {
        dateFrom: true,
      },
    });

    const hourCounts = new Map<number, number>();

    reservations.forEach((reservation) => {
      const hour = reservation.dateFrom.getHours();
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    });

    return Array.from(hourCounts.entries())
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => a.hour - b.hour);
  }

  async getTodayCapacityUtilization(
    today: Date,
    tx?: Prisma.TransactionClient
  ): Promise<{
    totalReservedSeats: number;
    reservationCount: number;
  }> {
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    const reservations = await this.db(tx).reservation.findMany({
      where: {
        status: { in: ["CONFIRMED", "ARRIVED"] },
        dateFrom: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        reservationTables: {
          include: {
            table: true,
          },
        },
      },
    });

    const totalReservedSeats = reservations.reduce((total, reservation) => {
      return total + reservation.personCount;
    }, 0);

    return {
      totalReservedSeats,
      reservationCount: reservations.length,
    };
  }
}
