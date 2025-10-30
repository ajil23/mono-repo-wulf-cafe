import { MenuCategory, Prisma } from "../../../../prisma/generated/prisma";
import { CreateMenuCategoryDTO } from "../dtos/MenuDTOs";
import { inject, injectable } from "tsyringe";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";

@injectable()
export class MenuCategoryRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: CreateMenuCategoryDTO,
    tx?: Prisma.TransactionClient
  ): Promise<MenuCategory> {
    return await this.db(tx).menuCategory.create({
      data: {
        name: data.name,
        slug: data.slug,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<MenuCategory | null> {
    return await this.db(tx).menuCategory.findUnique({
      where: { id, deletedAt: null },
      include: {
        _count: {
          select: { items: true },
        },
      },
    });
  }

  async findBySlug(
    slug: string,
    tx?: Prisma.TransactionClient
  ): Promise<MenuCategory | null> {
    return await this.db(tx).menuCategory.findUnique({
      where: { slug, deletedAt: null },
    });
  }

  async update(
    id: number,
    data: Partial<CreateMenuCategoryDTO>,
    tx?: Prisma.TransactionClient
  ): Promise<MenuCategory> {
    return await this.db(tx).menuCategory.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.slug && { slug: data.slug }),
      },
    });
  }

  async delete(id: number, tx?: Prisma.TransactionClient): Promise<void> {
    await this.db(tx).menuCategory.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ==================== QUERY AND FILTERING ====================

  async findAllWithItems(tx?: Prisma.TransactionClient): Promise<any[]> {
    return await this.db(tx).menuCategory.findMany({
      where: { deletedAt: null },
      include: {
        items: {
          where: { deletedAt: null },
          include: {
            ingredients: {
              include: {
                ingredient: true,
              },
            },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  async findAllWithPagination(
    page: number = 1,
    limit: number = 10,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    const [categories, total] = await Promise.all([
      this.db(tx).menuCategory.findMany({
        where: { deletedAt: null },
        include: {
          _count: {
            select: { items: true },
          },
        },
        skip: offset,
        take: limit,
        orderBy: { name: "asc" },
      }),
      this.db(tx).menuCategory.count({
        where: { deletedAt: null },
      }),
    ]);

    return { data: categories, total };
  }

  async findAll(tx?: Prisma.TransactionClient): Promise<MenuCategory[]> {
    return await this.db(tx).menuCategory.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    });
  }
}
