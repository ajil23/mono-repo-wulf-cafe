import { Prisma } from "../../../prisma/generated/prisma";
import { inject, injectable } from "tsyringe";
import { BaseRepository } from "../BaseRepository";
import DatabaseService from "../../config/db";

@injectable()
export class GuestSessionRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  async findByDeviceAndTable(
    deviceId: string,
    tableId: number,
    tx?: Prisma.TransactionClient
  ) {
    return await this.db(tx).guestSession.findUnique({
      where: { deviceId_tableId: { deviceId, tableId } },
      include: {
        activeOrder: {
          where: { status: { in: ["PENDING", "PREPARING", "READY"] } },
        },
      },
    });
  }

  async findActiveLockForTable(
    tableId: number,
    excludeDeviceId?: string,
    tx?: Prisma.TransactionClient
  ) {
    return await this.db(tx).guestSession.findMany({
      where: {
        tableId,
        ...(excludeDeviceId && { deviceId: { not: excludeDeviceId } }),
        OR: [
          { expiresAt: { gt: new Date() } },
          { expiresAt: null }, // Perpetual (active order)
        ],
      },
    });
  }

  // NEW: Atomic counter untuk prevent race condition
  async countActiveLockForTable(
    tableId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).guestSession.count({
      where: {
        tableId,
        OR: [{ expiresAt: { gt: new Date() } }, { expiresAt: null }],
      },
    });
  }

  async upsert(
    data: {
      deviceId: string;
      tableId: number;
      qrCodeString: string;
      expiresAt: Date;
    },
    tx?: Prisma.TransactionClient
  ) {
    // Check if session exists with active order
    const existing = await this.db(tx).guestSession.findUnique({
      where: {
        deviceId_tableId: { deviceId: data.deviceId, tableId: data.tableId },
      },
    });

    // If has active order, don't overwrite - just return existing
    if (existing?.activeOrderId) {
      return existing;
    }

    // Safe to upsert
    return await this.db(tx).guestSession.upsert({
      where: {
        deviceId_tableId: { deviceId: data.deviceId, tableId: data.tableId },
      },
      create: data,
      update: {
        qrCodeString: data.qrCodeString,
        expiresAt: data.expiresAt,
        lockedAt: new Date(),
      },
    });
  }

  async deleteById(sessionId: string, tx?: Prisma.TransactionClient) {
    await this.db(tx).guestSession.delete({ where: { id: sessionId } });
  }

  async deleteManyByTableIds(
    tableIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).guestSession.deleteMany({
      where: { tableId: { in: tableIds } },
    });
    return result.count;
  }

  async findExpired(tx?: Prisma.TransactionClient) {
    return await this.db(tx).guestSession.findMany({
      where: { expiresAt: { lt: new Date() }, activeOrderId: null },
    });
  }

  async deleteExpired(tx?: Prisma.TransactionClient) {
    const now = new Date();
    const ONE_HOUR_AGO = new Date(now.getTime() - 60 * 60 * 1000);

    // Find expired sessions
    const expiredSessions = await this.db(tx).guestSession.findMany({
      where: {
        OR: [
          // Type 1: Expired browsing session (no order)
          {
            expiresAt: { lt: now },
            activeOrderId: null,
          },
          // Type 2: Completed/Canceled order (auto cleanup after 1 hour)
          {
            activeOrder: {
              status: { in: ["COMPLETED", "CANCELED"] },
              updatedAt: { lt: ONE_HOUR_AGO },
            },
          },
        ],
      },
      select: { id: true, tableId: true },
    });

    if (expiredSessions.length === 0) {
      return { count: 0, deletedSessions: [] };
    }

    await this.db(tx).guestSession.deleteMany({
      where: { id: { in: expiredSessions.map((s) => s.id) } },
    });

    return {
      count: expiredSessions.length,
      deletedSessions: expiredSessions,
    };
  }

  async findById(sessionId: string, tx?: Prisma.TransactionClient) {
    return await this.db(tx).guestSession.findUnique({
      where: { id: sessionId },
      include: { table: true },
    });
  }

  async linkOrder(
    orderId: number,
    sessionId: string,
    tx?: Prisma.TransactionClient
  ) {
    await this.db(tx).guestSession.update({
      where: { id: sessionId },
      data: { activeOrderId: orderId },
    });
  }

  async markAsActive(sessionId: string, tx?: Prisma.TransactionClient) {
    return await this.db(tx).guestSession.update({
      where: { id: sessionId },
      data: { expiresAt: null },
    });
  }

  async findByOrderId(orderId: number, tx?: Prisma.TransactionClient) {
    return await this.db(tx).guestSession.findFirst({
      where: { activeOrderId: orderId },
    });
  }
}
