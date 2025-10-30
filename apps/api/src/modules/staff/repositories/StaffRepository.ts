import { inject, injectable } from "tsyringe";
import DatabaseService from "../../../config/db";
import { CreateStaffDTO } from "../dtos/StaffDTOs";
import { Prisma, Staff } from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";

@injectable()
export class StaffRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD & QUERYING ====================

  async create(
    data: CreateStaffDTO,
    tx?: Prisma.TransactionClient
  ): Promise<Staff> {
    return await this.db(tx).staff.create({
      data: {
        username: data.username,
        email: data.email,
        password: data.password,
        roleId: data.roleId,
        refreshToken: data.refreshToken ?? "",
      },
      include: {
        role: true,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<Prisma.StaffGetPayload<{ include: { role: true } }> | null> {
    return await this.db(tx).staff.findUnique({
      where: { id },
      include: { role: true },
    });
  }

  async findByUsername(
    username: string,
    tx?: Prisma.TransactionClient
  ): Promise<Prisma.StaffGetPayload<{ include: { role: true } }> | null> {
    return await this.db(tx).staff.findUnique({
      where: {
        username,
      },
      include: { role: true },
    });
  }

  async findByEmail(
    email: string,
    tx?: Prisma.TransactionClient
  ): Promise<Prisma.StaffGetPayload<{ include: { role: true } }> | null> {
    return await this.db(tx).staff.findUnique({
      where: { email },
      include: { role: true },
    });
  }

  async findAllActive(
    page: number = 1,
    limit: number = 10,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    const [staff, total] = await Promise.all([
      this.db(tx).staff.findMany({
        where: { isActive: true },
        include: { role: true },
        skip: offset,
        take: limit,
        orderBy: [{ role: { name: "asc" } }, { createdAt: "desc" }],
      }),
      this.db(tx).staff.count({ where: { isActive: true } }),
    ]);

    return { data: staff, total };
  }

  // ==================== ACCOUNT MANAGEMENT ====================

  async changePassword(
    id: number,
    hashedPassword: string,
    tx?: Prisma.TransactionClient
  ): Promise<Staff | null> {
    return await this.db(tx).staff.update({
      where: { id },
      data: {
        password: hashedPassword,
      },
    });
  }

  async update(id: number, data: any, tx?: Prisma.TransactionClient) {
    return await this.db(tx).staff.update({
      where: { id },
      data,
      include: {
        role: true,
      },
    });
  }

  async softDelete(id: number, tx?: Prisma.TransactionClient): Promise<void> {
    await this.db(tx).staff.update({
      where: { id },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });
  }
}
